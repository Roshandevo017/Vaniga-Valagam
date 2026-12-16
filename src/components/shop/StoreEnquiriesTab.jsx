"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ENQUIRY_STATUSES, ENQUIRY_TYPES } from "@/lib/shop/enquiries";

export default function StoreEnquiriesTab({ permissions, onNavigateTab }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [shopConfigured, setShopConfigured] = useState(true);
  const [enquiries, setEnquiries] = useState([]);
  const [staff, setStaff] = useState([]);
  const [products, setProducts] = useState([]);
  const [summary, setSummary] = useState({ total: 0, newCount: 0, inProgressCount: 0, convertedCount: 0 });
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [filterType, setFilterType] = useState("ALL");
  const [selectedId, setSelectedId] = useState(null);

  // Create form state
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({
    type: "CUSTOMER",
    customerName: "",
    customerPhone: "",
    customerEmail: "",
    productId: "",
    subject: "",
    message: "",
  });

  // Detail edit state
  const [editStatus, setEditStatus] = useState("NEW");
  const [editAssignedTo, setEditAssignedTo] = useState("");
  const [editFollowUp, setEditFollowUp] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [responseMessage, setResponseMessage] = useState("");
  const [responseChannel, setResponseChannel] = useState("INTERNAL");

  const canManage = Boolean(permissions?.canManageOrders || permissions?.canManageSettings);

  const loadEnquiries = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/shop/enquiries");
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error?.message || "Failed to load enquiries.");
      }
      const data = json.data;
      setShopConfigured(Boolean(data.shopConfigured));
      setEnquiries(data.enquiries || []);
      setStaff(data.staff || []);
      setProducts(data.products || []);
      setSummary(data.summary || { total: 0, newCount: 0, inProgressCount: 0, convertedCount: 0 });
    } catch (err) {
      setError(err.message || "Failed to load enquiries.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEnquiries();
  }, [loadEnquiries]);

  const selectedEnquiry = enquiries.find((e) => e.id === selectedId) || null;

  useEffect(() => {
    if (selectedEnquiry) {
      setEditStatus(selectedEnquiry.status || "NEW");
      setEditAssignedTo(selectedEnquiry.assignedToUserId || "");
      setEditFollowUp(selectedEnquiry.followUpDate || "");
      setEditNotes(selectedEnquiry.internalNotes || "");
      setResponseMessage("");
    }
  }, [selectedEnquiry]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!canManage) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const prod = products.find((p) => p.id === createForm.productId);
      const res = await fetch("/api/v1/shop/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...createForm,
          productName: prod ? prod.name : "",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error?.message || "Failed to create enquiry.");
      }
      setSuccess("Enquiry created.");
      setShowCreate(false);
      setCreateForm({
        type: "CUSTOMER",
        customerName: "",
        customerPhone: "",
        customerEmail: "",
        productId: "",
        subject: "",
        message: "",
      });
      await loadEnquiries();
      if (json.data?.enquiry?.id) setSelectedId(json.data.enquiry.id);
    } catch (err) {
      setError(err.message || "Failed to create enquiry.");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async () => {
    if (!selectedEnquiry || !canManage) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const res = await fetch(`/api/v1/shop/enquiries/${selectedEnquiry.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: editStatus,
          assignedToUserId: editAssignedTo || null,
          followUpDate: editFollowUp || null,
          internalNotes: editNotes,
          responseMessage: responseMessage.trim() || undefined,
          responseChannel,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error?.message || "Failed to update enquiry.");
      }
      setSuccess("Enquiry updated.");
      setResponseMessage("");
      await loadEnquiries();
    } catch (err) {
      setError(err.message || "Failed to update enquiry.");
    } finally {
      setSaving(false);
    }
  };

  const handleConvert = async () => {
    if (!selectedEnquiry || !canManage) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const res = await fetch(`/api/v1/shop/enquiries/${selectedEnquiry.id}`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error?.message || "Failed to convert enquiry.");
      }
      setSuccess(
        json.data?.alreadyExisted
          ? "Linked to existing CRM customer record."
          : "Converted to new CRM customer record."
      );
      await loadEnquiries();
    } catch (err) {
      setError(err.message || "Failed to convert enquiry.");
    } finally {
      setSaving(false);
    }
  };

  const filtered = enquiries.filter((e) => {
    if (filterStatus !== "ALL" && e.status !== filterStatus) return false;
    if (filterType !== "ALL" && e.type !== filterType) return false;
    return true;
  });

  if (loading) {
    return <div className="p-6 text-sm text-gray-500">Loading storefront enquiries...</div>;
  }

  if (!shopConfigured) {
    return (
      <div className="p-6 bg-white rounded-lg border border-gray-200 space-y-3">
        <h3 className="text-base font-semibold text-gray-900">Storefront Not Configured</h3>
        <p className="text-sm text-gray-600">Configure your online store first to manage customer enquiries.</p>
        {onNavigateTab && (
          <button
            type="button"
            onClick={() => onNavigateTab("configuration")}
            className="px-4 py-2 text-sm font-medium text-on-primary bg-primary rounded-control hover:bg-primary-hover"
          >
            Go to Store Configuration
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Storefront Enquiries</h2>
          <p className="text-sm text-gray-500">Manage customer, product, and general enquiries and convert leads to CRM customers.</p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="px-4 py-2 text-sm font-medium text-on-primary bg-primary rounded-control hover:bg-primary-hover"
          >
            {showCreate ? "Close Form" : "+ New Enquiry"}
          </button>
        )}
      </div>

      {error && <div className="p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-md">{error}</div>}
      {success && <div className="p-3 text-sm text-green-700 bg-green-50 border border-green-200 rounded-md">{success}</div>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 bg-white border border-gray-200 rounded-lg">
          <div className="text-xs text-gray-500">Total Enquiries</div>
          <div className="text-2xl font-semibold text-gray-900">{summary.total}</div>
        </div>
        <div className="p-4 bg-white border border-gray-200 rounded-lg">
          <div className="text-xs text-gray-500">New</div>
          <div className="text-2xl font-semibold text-primary">{summary.newCount}</div>
        </div>
        <div className="p-4 bg-white border border-gray-200 rounded-lg">
          <div className="text-xs text-gray-500">In Progress</div>
          <div className="text-2xl font-semibold text-amber-600">{summary.inProgressCount}</div>
        </div>
        <div className="p-4 bg-white border border-gray-200 rounded-lg">
          <div className="text-xs text-gray-500">Converted to CRM</div>
          <div className="text-2xl font-semibold text-green-600">{summary.convertedCount}</div>
        </div>
      </div>

      {showCreate && canManage && (
        <form onSubmit={handleCreate} className="p-5 bg-white border border-gray-200 rounded-lg space-y-4">
          <h3 className="text-base font-medium text-gray-900">Create Enquiry</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Type</label>
              <select
                value={createForm.type}
                onChange={(e) => setCreateForm({ ...createForm, type: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md"
              >
                {ENQUIRY_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Customer Name *</label>
              <input
                type="text"
                required
                value={createForm.customerName}
                onChange={(e) => setCreateForm({ ...createForm, customerName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Phone *</label>
              <input
                type="text"
                required
                value={createForm.customerPhone}
                onChange={(e) => setCreateForm({ ...createForm, customerPhone: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Email</label>
              <input
                type="email"
                value={createForm.customerEmail}
                onChange={(e) => setCreateForm({ ...createForm, customerEmail: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md"
              />
            </div>
            {createForm.type === "PRODUCT" && (
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Product</label>
                <select
                  value={createForm.productId}
                  onChange={(e) => setCreateForm({ ...createForm, productId: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md"
                >
                  <option value="">Select product...</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Subject</label>
              <input
                type="text"
                value={createForm.subject}
                onChange={(e) => setCreateForm({ ...createForm, subject: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Message *</label>
            <textarea
              required
              rows={3}
              value={createForm.message}
              onChange={(e) => setCreateForm({ ...createForm, message: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 text-sm border border-gray-300 rounded-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-on-primary bg-primary rounded-control hover:bg-primary-hover disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Enquiry"}
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-3">
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="px-3 py-1.5 text-sm border border-gray-300 rounded-md bg-white"
        >
          <option value="ALL">All Statuses</option>
          {ENQUIRY_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="px-3 py-1.5 text-sm border border-gray-300 rounded-md bg-white"
        >
          <option value="ALL">All Types</option>
          {ENQUIRY_TYPES.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-gray-200 rounded-lg overflow-hidden">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-gray-500">No enquiries match the selected filters.</div>
          ) : (
            <div className="divide-y divide-gray-200">
              {filtered.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full text-left p-4 hover:bg-gray-50 transition ${
                    selectedId === item.id ? "bg-brand-50/70" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-medium text-sm text-gray-900">
                      {item.customerName} <span className="text-xs text-gray-500">({item.customerPhone})</span>
                    </div>
                    <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-gray-100 text-gray-700">
                      {item.status}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-gray-500 flex flex-wrap gap-2">
                    <span className="font-medium text-primary">{item.type}</span>
                    {item.productName && <span>• {item.productName}</span>}
                    {item.assignedToName && <span>• Assigned: {item.assignedToName}</span>}
                    {item.followUpDate && <span>• Follow-up: {item.followUpDate}</span>}
                  </div>
                  <p className="mt-1 text-sm text-gray-700 line-clamp-2">{item.subject ? `${item.subject}: ` : ""}{item.message}</p>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-gray-200 rounded-lg p-5">
          {!selectedEnquiry ? (
            <div className="text-sm text-gray-500">Select an enquiry to view details, assign staff, log responses, or convert to a CRM customer.</div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-gray-900">{selectedEnquiry.customerName}</h3>
                  <div className="text-xs text-gray-500">{selectedEnquiry.customerPhone} {selectedEnquiry.customerEmail ? `• ${selectedEnquiry.customerEmail}` : ""}</div>
                </div>
                {canManage && !selectedEnquiry.convertedCustomerId && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleConvert}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 rounded-md hover:bg-emerald-700 disabled:opacity-50"
                  >
                    Convert to Customer
                  </button>
                )}
                {selectedEnquiry.convertedCustomerId && (
                  <span className="px-2 py-1 text-xs font-medium bg-emerald-50 text-emerald-700 rounded-md">
                    CRM Linked
                  </span>
                )}
              </div>

              <div className="p-3 bg-gray-50 rounded-md text-sm text-gray-700">
                {selectedEnquiry.subject && <div className="font-medium mb-1">{selectedEnquiry.subject}</div>}
                <div>{selectedEnquiry.message}</div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Status</label>
                  <select
                    disabled={!canManage}
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-md"
                  >
                    {ENQUIRY_STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Assign Staff</label>
                  <select
                    disabled={!canManage}
                    value={editAssignedTo}
                    onChange={(e) => setEditAssignedTo(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-md"
                  >
                    <option value="">Unassigned</option>
                    {staff.map((s) => (
                      <option key={s.id} value={s.id}>{s.name} ({s.role})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Follow-up Date</label>
                  <input
                    type="date"
                    disabled={!canManage}
                    value={editFollowUp}
                    onChange={(e) => setEditFollowUp(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-md"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Internal Notes</label>
                  <textarea
                    rows={2}
                    disabled={!canManage}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-md"
                  />
                </div>

                {canManage && (
                  <div className="pt-2 border-t border-gray-200 space-y-2">
                    <label className="block text-xs font-medium text-gray-700">Add Response</label>
                    <select
                      value={responseChannel}
                      onChange={(e) => setResponseChannel(e.target.value)}
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-md"
                    >
                      <option value="INTERNAL">Internal Log</option>
                      <option value="EMAIL">Email</option>
                      <option value="WHATSAPP">WhatsApp</option>
                      <option value="PHONE">Phone Call</option>
                    </select>
                    <textarea
                      rows={2}
                      placeholder="Write response..."
                      value={responseMessage}
                      onChange={(e) => setResponseMessage(e.target.value)}
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-md"
                    />
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleUpdate}
                      className="w-full px-4 py-2 text-sm font-medium text-on-primary bg-primary rounded-control hover:bg-primary-hover disabled:opacity-50"
                    >
                      {saving ? "Saving..." : "Save Changes"}
                    </button>
                  </div>
                )}

                {selectedEnquiry.responses?.length > 0 && (
                  <div className="pt-2 border-t border-gray-200 space-y-2">
                    <div className="text-xs font-medium text-gray-700">Response History</div>
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {selectedEnquiry.responses.map((r) => (
                        <div key={r.id} className="p-2 bg-gray-50 rounded text-xs">
                          <div className="font-medium text-gray-800">{r.authorName} • {r.channel}</div>
                          <div className="text-gray-600 mt-0.5">{r.message}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
