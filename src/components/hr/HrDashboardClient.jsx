"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { ErrorState } from "@/components/ui/EmptyState";
import { CardSkeleton, TableSkeleton } from "@/components/ui/LoadingState";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { Banknote, Calendar, Clock, Download, LogIn, LogOut, RefreshCw, TrendingUp, Users } from "lucide-react";

function money(v) {
  return `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function HrDashboardClient() {
  const flash = useFlash();
  const [tab, setTab] = useState("ATTENDANCE");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);

  const [leaveForm, setLeaveForm] = useState({ leaveType: "CASUAL", startDate: new Date().toISOString().slice(0, 10), endDate: new Date().toISOString().slice(0, 10), reason: "" });
  const [shiftForm, setShiftForm] = useState({ name: "", startTime: "09:00", endTime: "18:00", graceMinutes: "15" });
  const [salaryForm, setSalaryForm] = useState({ userId: "", designation: "Staff", department: "Operations", basicSalary: "15000", allowances: "0", deductions: "0", overtimeRatePerHour: "100", commissionPercent: "1" });
  const [payrollForm, setPayrollForm] = useState({ userId: "", monthKey: new Date().toISOString().slice(0, 7), overtimeHours: "0" });
  const [drawerOpenAmt, setDrawerOpenAmt] = useState("1000");
  const [drawerCloseAmt, setDrawerCloseAmt] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/hr", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Failed to load HR dashboard.");
      setData(json.data);
      const firstEmp = json.data.employees?.[0]?.userId;
      if (firstEmp) {
        setSalaryForm((p) => (p.userId ? p : { ...p, userId: firstEmp }));
        setPayrollForm((p) => (p.userId ? p : { ...p, userId: firstEmp }));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function act(payload, msg) {
    setBusy(true);
    try {
      const res = await fetch("/api/v1/hr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "Operation failed.");
      flash.success(msg);
      await load();
    } catch (err) {
      flash.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <CardSkeleton count={4} />
        <TableSkeleton rows={5} columns={5} />
      </div>
    );
  }
  if (error && !data) return <ErrorState title="HR Dashboard Unavailable" message={error} onRetry={load} />;

  const perms = data?.permissions || {};
  const employees = data?.employees || [];

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Total Employees" value={employees.length} />
        <Kpi label="Attendance Logs" value={(data?.attendance || []).length} />
        <Kpi label="Pending Leaves" value={(data?.leaves || []).filter((l) => l.status === "PENDING").length} />
        <Kpi label="Open Cash Drawers" value={(data?.drawers || []).filter((d) => d.status === "OPEN").length} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-border bg-surface p-1.5">
          {[
            { id: "ATTENDANCE", label: "Attendance & Shifts", icon: Clock },
            { id: "LEAVES", label: "Leaves", icon: Calendar },
            { id: "PAYROLL", label: "Payroll & Payslips", icon: Banknote },
            { id: "DRAWER", label: "POS Cash Drawer", icon: Users },
            { id: "PERFORMANCE", label: "Performance", icon: TrendingUp },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${tab === t.id ? "bg-brand-600 text-white" : "text-ink-muted hover:bg-surface-subtle"}`}>
                <Icon className="size-3.5" /> {t.label}
              </button>
            );
          })}
        </div>
        <button type="button" onClick={load} className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold hover:bg-surface-subtle"><RefreshCw className="size-3.5" /> Refresh</button>
      </div>

      {tab === "ATTENDANCE" && (
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => act({ action: "CHECK_IN" }, "Checked in successfully.")} className="inline-flex items-center gap-1.5 rounded-xl bg-success px-4 py-2.5 font-semibold text-white">
              <LogIn className="size-4" /> Check In Now
            </button>
            <button type="button" disabled={busy} onClick={() => act({ action: "CHECK_OUT" }, "Checked out successfully.")} className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-4 py-2.5 font-semibold hover:bg-surface-subtle">
              <LogOut className="size-4" /> Check Out Now
            </button>
          </div>
          {perms.isManager && (
            <form onSubmit={(e) => { e.preventDefault(); act({ action: "SAVE_SHIFT", ...shiftForm, graceMinutes: Number(shiftForm.graceMinutes) }, "Shift saved."); setShiftForm({ name: "", startTime: "09:00", endTime: "18:00", graceMinutes: "15" }); }} className="rounded-2xl border border-border bg-surface p-4 shadow-card grid gap-2 sm:grid-cols-5">
              <input required placeholder="Shift Name (e.g. Evening)" value={shiftForm.name} onChange={(e) => setShiftForm((p) => ({ ...p, name: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2" />
              <input type="time" value={shiftForm.startTime} onChange={(e) => setShiftForm((p) => ({ ...p, startTime: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2" />
              <input type="time" value={shiftForm.endTime} onChange={(e) => setShiftForm((p) => ({ ...p, endTime: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2" />
              <input type="number" placeholder="Grace min" value={shiftForm.graceMinutes} onChange={(e) => setShiftForm((p) => ({ ...p, graceMinutes: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2" />
              <button type="submit" disabled={busy} className="rounded-xl bg-brand-600 px-3 py-2 font-semibold text-white">Save Shift</button>
            </form>
          )}
          <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-card">
            <table className="w-full text-left">
              <thead className="border-b border-border bg-surface-subtle text-ink-muted"><tr><th className="px-4 py-2.5">Time</th><th className="px-4 py-2.5">Employee</th><th className="px-4 py-2.5">Action</th></tr></thead>
              <tbody className="divide-y divide-border">
                {(data?.attendance || []).map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-2.5 text-ink-muted">{new Date(a.createdAt).toLocaleString("en-IN")}</td>
                    <td className="px-4 py-2.5 font-medium">{a.meta?.employeeName || "-"}</td>
                    <td className="px-4 py-2.5"><Badge tone={a.action === "CHECK_IN" ? "success" : "info"}>{a.action}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "LEAVES" && (
        <div className="space-y-4 text-xs">
          <form onSubmit={(e) => { e.preventDefault(); act({ action: "APPLY_LEAVE", ...leaveForm }, "Leave request submitted."); setLeaveForm((p) => ({ ...p, reason: "" })); }} className="rounded-2xl border border-border bg-surface p-4 shadow-card grid gap-2 sm:grid-cols-5">
            <select value={leaveForm.leaveType} onChange={(e) => setLeaveForm((p) => ({ ...p, leaveType: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2">
              {["CASUAL", "SICK", "EARNED", "UNPAID"].map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
            <input type="date" value={leaveForm.startDate} onChange={(e) => setLeaveForm((p) => ({ ...p, startDate: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2" />
            <input type="date" value={leaveForm.endDate} onChange={(e) => setLeaveForm((p) => ({ ...p, endDate: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2" />
            <input required placeholder="Reason" value={leaveForm.reason} onChange={(e) => setLeaveForm((p) => ({ ...p, reason: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2" />
            <button type="submit" disabled={busy} className="rounded-xl bg-brand-600 px-3 py-2 font-semibold text-white">Apply Leave</button>
          </form>
          <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-card">
            <table className="w-full text-left">
              <thead className="border-b border-border bg-surface-subtle text-ink-muted"><tr><th className="px-4 py-2.5">Employee</th><th className="px-4 py-2.5">Type / Dates</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Action</th></tr></thead>
              <tbody className="divide-y divide-border">
                {(data?.leaves || []).map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-2.5 font-medium">{l.meta?.employeeName}</td>
                    <td className="px-4 py-2.5">{l.meta?.leaveType} ({l.meta?.startDate} → {l.meta?.endDate})</td>
                    <td className="px-4 py-2.5"><Badge tone={l.status === "APPROVED" ? "success" : l.status === "REJECTED" ? "danger" : "warning"}>{l.status}</Badge></td>
                    <td className="px-4 py-2.5 flex gap-1.5">
                      {perms.canApproveLeaves && l.status === "PENDING" && (
                        <>
                          <button type="button" onClick={() => act({ action: "DECIDE_LEAVE", leaveId: l.id, decision: "APPROVED" }, "Leave approved.")} className="rounded bg-success px-2 py-0.5 text-white font-semibold">Approve</button>
                          <button type="button" onClick={() => act({ action: "DECIDE_LEAVE", leaveId: l.id, decision: "REJECTED" }, "Leave rejected.")} className="rounded border border-border px-2 py-0.5 text-danger">Reject</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "PAYROLL" && (
        <div className="space-y-4 text-xs">
          {perms.canViewSalaries && (
            <div className="grid gap-4 md:grid-cols-2">
              <form onSubmit={(e) => { e.preventDefault(); act({ action: "SAVE_SALARY", ...salaryForm }, "Salary structure saved."); }} className="rounded-2xl border border-border bg-surface p-4 shadow-card space-y-2">
                <h3 className="text-sm font-semibold">Configure Salary Structure</h3>
                <select value={salaryForm.userId} onChange={(e) => setSalaryForm((p) => ({ ...p, userId: e.target.value }))} className="w-full rounded-xl border border-border bg-porcelain px-3 py-2">
                  {employees.map((em) => <option key={em.userId} value={em.userId}>{em.fullName}</option>)}
                </select>
                <div className="grid gap-2 grid-cols-2">
                  <input placeholder="Basic Salary (₹)" type="number" value={salaryForm.basicSalary} onChange={(e) => setSalaryForm((p) => ({ ...p, basicSalary: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2" />
                  <input placeholder="Allowances (₹)" type="number" value={salaryForm.allowances} onChange={(e) => setSalaryForm((p) => ({ ...p, allowances: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2" />
                  <input placeholder="Deductions (₹)" type="number" value={salaryForm.deductions} onChange={(e) => setSalaryForm((p) => ({ ...p, deductions: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2" />
                  <input placeholder="Commission %" type="number" step="0.1" value={salaryForm.commissionPercent} onChange={(e) => setSalaryForm((p) => ({ ...p, commissionPercent: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2" />
                </div>
                <button type="submit" disabled={busy} className="rounded-xl bg-brand-600 px-4 py-2 font-semibold text-white">Save Structure</button>
              </form>

              <form onSubmit={(e) => { e.preventDefault(); act({ action: "RUN_PAYROLL", ...payrollForm, overtimeHours: Number(payrollForm.overtimeHours) }, "Payroll generated with live commission!"); }} className="rounded-2xl border border-border bg-surface p-4 shadow-card space-y-2">
                <h3 className="text-sm font-semibold">Generate Monthly Payroll</h3>
                <select value={payrollForm.userId} onChange={(e) => setPayrollForm((p) => ({ ...p, userId: e.target.value }))} className="w-full rounded-xl border border-border bg-porcelain px-3 py-2">
                  {employees.map((em) => <option key={em.userId} value={em.userId}>{em.fullName}</option>)}
                </select>
                <div className="grid gap-2 grid-cols-2">
                  <input type="month" value={payrollForm.monthKey} onChange={(e) => setPayrollForm((p) => ({ ...p, monthKey: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2" />
                  <input type="number" placeholder="Overtime Hours" value={payrollForm.overtimeHours} onChange={(e) => setPayrollForm((p) => ({ ...p, overtimeHours: e.target.value }))} className="rounded-xl border border-border bg-porcelain px-3 py-2" />
                </div>
                <button type="submit" disabled={busy} className="rounded-xl bg-brand-600 px-4 py-2 font-semibold text-white">Run Payroll</button>
              </form>
            </div>
          )}

          <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-card">
            <table className="w-full text-left">
              <thead className="border-b border-border bg-surface-subtle text-ink-muted"><tr><th className="px-4 py-2.5">Month</th><th className="px-4 py-2.5">Employee</th><th className="px-4 py-2.5">Commission</th><th className="px-4 py-2.5">Net Pay</th><th className="px-4 py-2.5">Payslip</th></tr></thead>
              <tbody className="divide-y divide-border">
                {(data?.payrolls || []).map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-2.5 font-mono">{p.meta?.monthKey}</td>
                    <td className="px-4 py-2.5 font-medium">{p.meta?.employeeName}</td>
                    <td className="px-4 py-2.5">{money(p.meta?.commission)}</td>
                    <td className="px-4 py-2.5 font-bold">{money(p.meta?.netPay)}</td>
                    <td className="px-4 py-2.5">
                      <a href={`/api/v1/hr/payslip/${p.id}`} className="inline-flex items-center gap-1 rounded border border-border px-2.5 py-1 font-semibold hover:bg-surface-subtle">
                        <Download className="size-3" /> PDF
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "DRAWER" && (
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap gap-2 items-center">
            <input type="number" value={drawerOpenAmt} onChange={(e) => setDrawerOpenAmt(e.target.value)} placeholder="Opening Cash (₹)" className="rounded-xl border border-border bg-surface px-3 py-2 w-44" />
            <button type="button" disabled={busy} onClick={() => act({ action: "OPEN_DRAWER", openingBalance: Number(drawerOpenAmt) }, "Cash drawer opened.")} className="rounded-xl bg-brand-600 px-4 py-2 font-semibold text-white">Open Drawer</button>
          </div>
          <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-card">
            <table className="w-full text-left">
              <thead className="border-b border-border bg-surface-subtle text-ink-muted"><tr><th className="px-4 py-2.5">Cashier</th><th className="px-4 py-2.5">Opening</th><th className="px-4 py-2.5">Expected / Actual</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Action</th></tr></thead>
              <tbody className="divide-y divide-border">
                {(data?.drawers || []).map((d) => (
                  <tr key={d.id}>
                    <td className="px-4 py-2.5 font-medium">{d.meta?.cashierName}</td>
                    <td className="px-4 py-2.5">{money(d.meta?.openingBalance)}</td>
                    <td className="px-4 py-2.5">{d.meta?.expectedCash !== undefined ? `${money(d.meta.expectedCash)} / ${money(d.meta.actualCash)}` : "-"}</td>
                    <td className="px-4 py-2.5"><Badge tone={d.status === "CLOSED" || d.status === "APPROVED" ? "success" : d.status === "VARIANCE_PENDING" ? "danger" : "info"}>{d.status}</Badge></td>
                    <td className="px-4 py-2.5 flex gap-2 items-center">
                      {d.status === "OPEN" && (
                        <>
                          <input type="number" placeholder="Actual ₹" value={drawerCloseAmt} onChange={(e) => setDrawerCloseAmt(e.target.value)} className="w-24 rounded border border-border px-2 py-1" />
                          <button type="button" onClick={() => act({ action: "CLOSE_DRAWER", drawerId: d.id, actualCash: Number(drawerCloseAmt) }, "Cash drawer closed & reconciled.")} className="rounded bg-brand-600 px-2.5 py-1 text-white font-semibold">Close</button>
                        </>
                      )}
                      {d.status === "VARIANCE_PENDING" && perms.canApproveCashDrawer && (
                        <button type="button" onClick={() => act({ action: "APPROVE_DRAWER", drawerId: d.id }, "Discrepancy approved.")} className="rounded border border-border px-2.5 py-1 font-semibold">Approve Variance</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "PERFORMANCE" && (
        <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-card text-xs">
          <table className="w-full text-left">
            <thead className="border-b border-border bg-surface-subtle text-ink-muted"><tr><th className="px-4 py-2.5">Employee</th><th className="px-4 py-2.5">Email</th><th className="px-4 py-2.5">Orders Billed</th><th className="px-4 py-2.5">Total Sales Revenue</th></tr></thead>
            <tbody className="divide-y divide-border">
              {employees.map((em) => (
                <tr key={em.userId}>
                  <td className="px-4 py-2.5 font-semibold">{em.fullName}</td>
                  <td className="px-4 py-2.5 text-ink-muted">{em.email}</td>
                  <td className="px-4 py-2.5">{em.performance?.orders ?? 0}</td>
                  <td className="px-4 py-2.5 font-bold text-success">{money(em.performance?.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Kpi({ label, value }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-4 shadow-card">
      <div className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">{label}</div>
      <div className="mt-1 font-display text-2xl font-bold text-ink">{value}</div>
    </div>
  );
}
