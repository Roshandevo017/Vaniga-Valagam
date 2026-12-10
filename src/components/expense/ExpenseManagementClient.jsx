"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";
import { TableSkeleton } from "@/components/ui/LoadingState";
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";

const INPUT_CLASS =
  "mt-1 w-full rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20";

export function ExpenseManagementClient() {
  const [activeTab, setActiveTab] = useState("expenses"); // "expenses" | "categories" | "summary"

  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [branches, setBranches] = useState([]);
  const [summary, setSummary] = useState({
    totalCount: 0,
    totalRecordedAmount: 0,
    approvedAmount: 0,
    pendingAmount: 0,
    byCategory: [],
    byBranch: [],
    byDate: [],
  });
  const [permissions, setPermissions] = useState({
    canRead: true,
    canWrite: false,
    canApprove: false,
    isBusinessWide: true,
  });

  // Filters
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [branchFilter, setBranchFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  // Expense Modal
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [expenseForm, setExpenseForm] = useState({
    title: "",
    description: "",
    categoryId: "",
    branchId: "",
    amount: "",
    expenseDate: new Date().toISOString().slice(0, 10),
    paymentMethod: "CASH",
    referenceNumber: "",
    receiptUrl: "",
  });

  // Category Modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [catForm, setCatForm] = useState({ name: "", description: "", isActive: true });

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  useSyncedFlash(error || formError, feedback);
  const { beginRequest, isCurrent } = useLatestRequest();

  const loadExpenses = useCallback(async (qVal, catVal, brVal, stVal) => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (qVal.trim()) params.set("q", qVal.trim());
      if (catVal && catVal !== "all") params.set("categoryId", catVal);
      if (brVal && brVal !== "all") params.set("branchId", brVal);
      if (stVal && stVal !== "ALL") params.set("status", stVal);

      const { res, json } = await fetchJsonWithTimeout(
        `/api/v1/expenses?${params.toString()}`,
        { signal }
      );
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || "Unable to load expenses.");
        return;
      }
      setExpenses(json.data.expenses || []);
      setCategories(json.data.categories || []);
      setBranches(json.data.branches || []);
      if (json.data.summary) setSummary(json.data.summary);
      if (json.data.permissions) setPermissions(json.data.permissions);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Network error while loading expenses.");
    } finally {
      if (isCurrent(requestId)) {
        setLoading(false);
      }
    }
  }, [beginRequest, isCurrent]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadExpenses(search, categoryFilter, branchFilter, statusFilter);
    }, 200);
    return () => clearTimeout(timer);
  }, [search, categoryFilter, branchFilter, statusFilter, loadExpenses]);

  function openCreateExpense() {
    setEditingExpense(null);
    setExpenseForm({
      title: "",
      description: "",
      categoryId: categories[0]?.id || "",
      branchId: branches[0]?.id || "",
      amount: "",
      expenseDate: new Date().toISOString().slice(0, 10),
      paymentMethod: "CASH",
      referenceNumber: "",
      receiptUrl: "",
    });
    setFormError("");
    setExpenseModalOpen(true);
  }

  function openEditExpense(exp) {
    setEditingExpense(exp);
    setExpenseForm({
      title: exp.title || "",
      description: exp.description || "",
      categoryId: exp.categoryId || "",
      branchId: exp.branchId || "",
      amount: String(exp.amount ?? ""),
      expenseDate: exp.expenseDate ? String(exp.expenseDate).slice(0, 10) : "",
      paymentMethod: exp.paymentMethod || "CASH",
      referenceNumber: exp.referenceNumber || "",
      receiptUrl: exp.receiptUrl || "",
    });
    setFormError("");
    setExpenseModalOpen(true);
  }

  async function handleExpenseSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setFormError("");
    setFeedback("");
    try {
      const isEdit = Boolean(editingExpense);
      const url = isEdit
        ? `/api/v1/expenses/${editingExpense.id}`
        : "/api/v1/expenses";
      const method = isEdit ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...expenseForm,
          categoryId: expenseForm.categoryId || null,
          amount: Number(expenseForm.amount),
          receiptUrl: expenseForm.receiptUrl || null,
          referenceNumber: expenseForm.referenceNumber || null,
          description: expenseForm.description || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFormError(json?.error?.message || "Unable to save expense.");
        return;
      }
      setFeedback(isEdit ? "Expense updated." : "Expense recorded.");
      setExpenseModalOpen(false);
      await loadExpenses(search, categoryFilter, branchFilter, statusFilter);
    } catch {
      setFormError("Network error while saving expense.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleApproval(expenseId, action) {
    setError("");
    setFeedback("");
    try {
      const res = await fetch(`/api/v1/expenses/${expenseId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || "Unable to update expense status.");
        return;
      }
      setFeedback(`Expense ${action === "APPROVE" ? "approved" : "rejected"}.`);
      await loadExpenses(search, categoryFilter, branchFilter, statusFilter);
    } catch {
      setError("Network error while updating expense status.");
    }
  }

  async function handleCategorySubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setFormError("");
    setFeedback("");
    try {
      const isEdit = Boolean(editingCategory);
      const url = isEdit
        ? `/api/v1/expenses/categories/${editingCategory.id}`
        : "/api/v1/expenses/categories";
      const method = isEdit ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(catForm),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFormError(json?.error?.message || "Unable to save category.");
        return;
      }
      setFeedback(isEdit ? "Expense category updated." : "Expense category created.");
      setCatModalOpen(false);
      await loadExpenses(search, categoryFilter, branchFilter, statusFilter);
    } catch {
      setFormError("Network error while saving category.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <p className="text-xs font-semibold text-ink-muted">Total Expenses</p>
          <p className="mt-1 text-2xl font-bold text-ink">{summary.totalCount}</p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <p className="text-xs font-semibold text-ink-muted">Active Spend</p>
          <p className="mt-1 text-2xl font-bold text-ink">
            {Number(summary.totalRecordedAmount || 0).toFixed(2)}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <p className="text-xs font-semibold text-ink-muted">Approved Spend</p>
          <p className="mt-1 text-2xl font-bold text-success-700">
            {Number(summary.approvedAmount || 0).toFixed(2)}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <p className="text-xs font-semibold text-ink-muted">Pending Approval</p>
          <p className="mt-1 text-2xl font-bold text-brand-700">
            {Number(summary.pendingAmount || 0).toFixed(2)}
          </p>
        </div>
      </div>

      {/* Tabs & Primary Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl border border-border bg-surface p-1">
          {[
            { id: "expenses", label: "Expenses" },
            { id: "categories", label: `Categories (${categories.length})` },
            { id: "summary", label: "Expense Summary" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
                activeTab === t.id ? "bg-brand-600 text-white" : "text-ink-muted"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {permissions.canWrite ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setEditingCategory(null);
                setCatForm({ name: "", description: "", isActive: true });
                setFormError("");
                setCatModalOpen(true);
              }}
              className="rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold text-ink"
            >
              + Add Category
            </button>
            <button
              type="button"
              onClick={openCreateExpense}
              className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-brand-700"
            >
              + Record Expense
            </button>
          </div>
        ) : null}
      </div>

      {activeTab === "expenses" ? (
        <>
          <div className="grid gap-3 rounded-2xl border border-border bg-surface p-4 shadow-xs md:grid-cols-4">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, ref #, category..."
              className="rounded-xl border border-border px-3.5 py-2 text-sm"
            />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-border px-3.5 py-2 text-sm"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="rounded-xl border border-border px-3.5 py-2 text-sm"
            >
              <option value="all">All Branches</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} · {b.name}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-border px-3.5 py-2 text-sm"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>

          {loading && expenses.length === 0 ? (
            <TableSkeleton rows={5} columns={5} />
          ) : expenses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center">
              <h3 className="text-base font-bold text-ink">No expenses found</h3>
              <p className="mt-1 text-sm text-ink-muted">
                Record your first operating expense or adjust your filters.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-border text-left text-sm">
                  <thead className="bg-surface-muted/60 text-xs font-semibold uppercase text-ink-muted">
                    <tr>
                      <th className="px-5 py-3.5">Expense</th>
                      <th className="px-5 py-3.5">Category &amp; Branch</th>
                      <th className="px-5 py-3.5">Amount &amp; Method</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {expenses.map((exp) => (
                      <tr key={exp.id}>
                        <td className="px-5 py-4">
                          <Link
                            href={`/dashboard/expenses/${exp.id}`}
                            className="font-semibold text-ink hover:text-brand-700 hover:underline"
                          >
                            {exp.title}
                          </Link>
                          <div className="text-xs text-ink-muted">
                            {exp.expenseDate
                              ? new Date(exp.expenseDate).toLocaleDateString()
                              : "—"}
                          </div>
                        </td>
                        <td className="px-5 py-4 text-xs">
                          <div className="font-medium text-ink">
                            {exp.category?.name || "Uncategorized"}
                          </div>
                          <div className="text-ink-muted">
                            {exp.branch?.code} · {exp.branch?.name}
                          </div>
                        </td>
                        <td className="px-5 py-4 text-xs">
                          <div className="font-bold text-ink">
                            {Number(exp.amount).toFixed(2)}
                          </div>
                          <div className="text-ink-muted">{exp.paymentMethod}</div>
                        </td>
                        <td className="px-5 py-4">
                          <Badge
                            tone={
                              exp.status === "APPROVED"
                                ? "success"
                                : exp.status === "REJECTED"
                                  ? "danger"
                                  : "aqua"
                            }
                          >
                            {exp.status}
                          </Badge>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="inline-flex gap-2">
                            <Link
                              href={`/dashboard/expenses/${exp.id}`}
                              className="rounded-lg border border-border px-3 py-1 text-xs font-semibold text-ink"
                            >
                              Details
                            </Link>
                            {permissions.canWrite ? (
                              <button
                                type="button"
                                onClick={() => openEditExpense(exp)}
                                className="rounded-lg border border-border px-3 py-1 text-xs font-semibold text-brand-700"
                              >
                                Edit
                              </button>
                            ) : null}
                            {permissions.canApprove && exp.status === "PENDING" ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleApproval(exp.id, "APPROVE")}
                                  className="rounded-lg bg-success-600 px-3 py-1 text-xs font-semibold text-white"
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleApproval(exp.id, "REJECT")}
                                  className="rounded-lg border border-border px-3 py-1 text-xs font-semibold text-danger-700"
                                >
                                  Reject
                                </button>
                              </>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      ) : activeTab === "categories" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((c) => (
            <div
              key={c.id}
              className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5 shadow-xs"
            >
              <div>
                <div className="flex items-start justify-between">
                  <h3 className="font-bold text-ink">{c.name}</h3>
                  <Badge tone={c.isActive ? "success" : "neutral"}>
                    {c.isActive ? "Active" : "Inactive"}
                  </Badge>
                </div>
                <p className="mt-1.5 text-xs text-ink-muted">
                  {c.description || "No description."}
                </p>
              </div>
              {permissions.canWrite ? (
                <div className="mt-4 border-t border-border pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCategory(c);
                      setCatForm({
                        name: c.name,
                        description: c.description || "",
                        isActive: c.isActive,
                      });
                      setFormError("");
                      setCatModalOpen(true);
                    }}
                    className="rounded-lg border border-border px-3 py-1 text-xs font-semibold text-brand-700"
                  >
                    Edit Category
                  </button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      ) : (
        /* Summary Tab */
        <div className="grid gap-5 md:grid-cols-3">
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
            <h3 className="text-sm font-bold text-ink">By Category</h3>
            <ul className="mt-3 space-y-2 text-xs">
              {summary.byCategory.map((row) => (
                <li key={row.label} className="flex justify-between">
                  <span>{row.label}</span>
                  <span className="font-bold">{Number(row.amount).toFixed(2)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
            <h3 className="text-sm font-bold text-ink">By Branch</h3>
            <ul className="mt-3 space-y-2 text-xs">
              {summary.byBranch.map((row) => (
                <li key={row.label} className="flex justify-between">
                  <span>{row.label}</span>
                  <span className="font-bold">{Number(row.amount).toFixed(2)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
            <h3 className="text-sm font-bold text-ink">By Date</h3>
            <ul className="mt-3 space-y-2 text-xs">
              {summary.byDate.map((row) => (
                <li key={row.date} className="flex justify-between">
                  <span>{row.date}</span>
                  <span className="font-bold">{Number(row.amount).toFixed(2)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Expense Modal */}
      {expenseModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-xl">
            <h2 className="text-lg font-bold text-ink">
              {editingExpense ? "Edit Expense" : "Record Expense"}
            </h2>
            <form onSubmit={handleExpenseSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink">Title *</label>
                <input
                  type="text"
                  required
                  value={expenseForm.title}
                  onChange={(e) =>
                    setExpenseForm({ ...expenseForm, title: e.target.value })
                  }
                  className={INPUT_CLASS}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-ink">Branch *</label>
                  <select
                    required
                    value={expenseForm.branchId}
                    onChange={(e) =>
                      setExpenseForm({ ...expenseForm, branchId: e.target.value })
                    }
                    className={INPUT_CLASS}
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.code} · {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">Category</label>
                  <select
                    value={expenseForm.categoryId}
                    onChange={(e) =>
                      setExpenseForm({ ...expenseForm, categoryId: e.target.value })
                    }
                    className={INPUT_CLASS}
                  >
                    <option value="">Uncategorized</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">Amount *</label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={expenseForm.amount}
                    onChange={(e) =>
                      setExpenseForm({ ...expenseForm, amount: e.target.value })
                    }
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">Date *</label>
                  <input
                    type="date"
                    required
                    value={expenseForm.expenseDate}
                    onChange={(e) =>
                      setExpenseForm({ ...expenseForm, expenseDate: e.target.value })
                    }
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">
                    Payment Method
                  </label>
                  <select
                    value={expenseForm.paymentMethod}
                    onChange={(e) =>
                      setExpenseForm({ ...expenseForm, paymentMethod: e.target.value })
                    }
                    className={INPUT_CLASS}
                  >
                    <option value="CASH">Cash</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="UPI">UPI</option>
                    <option value="CARD">Card</option>
                    <option value="CHEQUE">Cheque</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">
                    Receipt URL
                  </label>
                  <input
                    type="url"
                    value={expenseForm.receiptUrl}
                    onChange={(e) =>
                      setExpenseForm({ ...expenseForm, receiptUrl: e.target.value })
                    }
                    placeholder="https://..."
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink">Description</label>
                <textarea
                  rows={2}
                  value={expenseForm.description}
                  onChange={(e) =>
                    setExpenseForm({ ...expenseForm, description: e.target.value })
                  }
                  className={INPUT_CLASS}
                />
              </div>
              <div className="flex justify-end gap-3 border-t border-border pt-4">
                <button
                  type="button"
                  onClick={() => setExpenseModalOpen(false)}
                  className="rounded-xl border border-border px-4 py-2 text-sm font-semibold text-ink-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white"
                >
                  {submitting ? "Saving..." : "Save Expense"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Category Modal */}
      {catModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-xl">
            <h2 className="text-lg font-bold text-ink">
              {editingCategory ? "Edit Expense Category" : "Create Expense Category"}
            </h2>
            <form onSubmit={handleCategorySubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink">Name *</label>
                <input
                  type="text"
                  required
                  value={catForm.name}
                  onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink">Description</label>
                <textarea
                  rows={2}
                  value={catForm.description}
                  onChange={(e) =>
                    setCatForm({ ...catForm, description: e.target.value })
                  }
                  className={INPUT_CLASS}
                />
              </div>
              <div className="flex justify-end gap-3 border-t border-border pt-4">
                <button
                  type="button"
                  onClick={() => setCatModalOpen(false)}
                  className="rounded-xl border border-border px-4 py-2 text-sm font-semibold text-ink-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white"
                >
                  Save Category
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
