import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useParams, Link } from "react-router-dom";
import { api, getErrorMessage } from "../api/client";
import type { Customer } from "../types";
import { useAuth } from "../context/AuthContext";
import { Card, PageHeader, Badge, Button, Textarea, Input, Label, ErrorBanner, EmptyState } from "../components/ui";

const statusTone: Record<string, "slate" | "green" | "amber"> = {
  LEAD: "amber", ACTIVE: "green", INACTIVE: "slate",
};

export default function CustomerDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const canAddNote = user?.role === "ADMIN" || user?.role === "SALES";

  async function load() {
    setLoading(true);
    try {
      const res = await api.get(`/customers/${id}`);
      setCustomer(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [id]);

  async function handleAddNote(e: FormEvent) {
    e.preventDefault();
    if (!note.trim()) return;
    setSubmitting(true);
    setError("");
    try {
      await api.post(`/customers/${id}/follow-ups`, {
        note,
        followUpDate: followUpDate || undefined,
      });
      setNote("");
      setFollowUpDate("");
      load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <div className="text-slate-400 text-sm">Loading...</div>;
  if (!customer) return <div className="text-slate-400 text-sm">Customer not found.</div>;

  return (
    <div>
      <Link to="/customers" className="text-sm text-blue-600 hover:underline mb-3 inline-block">← Back to customers</Link>
      <PageHeader
        title={customer.name}
        subtitle={customer.businessName || undefined}
        action={<Badge tone={statusTone[customer.status]}>{customer.status}</Badge>}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-5 lg:col-span-1">
          <h3 className="font-semibold text-slate-900 mb-3">Customer Details</h3>
          <dl className="space-y-2 text-sm">
            <Row label="Mobile" value={customer.mobile} />
            <Row label="Email" value={customer.email || "—"} />
            <Row label="Business" value={customer.businessName || "—"} />
            <Row label="GST Number" value={customer.gstNumber || "—"} />
            <Row label="Type" value={customer.customerType} />
            <Row label="Address" value={customer.address || "—"} />
            <Row label="Next Follow-up" value={customer.followUpDate ? customer.followUpDate.slice(0, 10) : "—"} />
            <Row label="Notes" value={customer.notes || "—"} />
          </dl>
        </Card>

        <div className="lg:col-span-2 space-y-6">
          <Card className="p-5">
            <h3 className="font-semibold text-slate-900 mb-3">Follow-up Notes</h3>
            {canAddNote && (
              <form onSubmit={handleAddNote} className="mb-4 space-y-2">
                <ErrorBanner message={error} />
                <Textarea
                  rows={2}
                  placeholder="Add a follow-up note..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
                <div className="flex gap-2 items-center">
                  <div className="flex-1">
                    <Label>Next follow-up date (optional)</Label>
                    <Input type="date" value={followUpDate} onChange={(e) => setFollowUpDate(e.target.value)} />
                  </div>
                  <Button type="submit" disabled={submitting} className="mt-5">Add Note</Button>
                </div>
              </form>
            )}
            {(!customer.followUps || customer.followUps.length === 0) ? (
              <EmptyState message="No follow-up notes yet." />
            ) : (
              <ul className="space-y-3">
                {customer.followUps.map((f) => (
                  <li key={f.id} className="border-l-2 border-blue-200 pl-3">
                    <p className="text-sm text-slate-700">{f.note}</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {new Date(f.createdAt).toLocaleString()}
                      {f.followUpDate && ` · Next follow-up: ${f.followUpDate.slice(0, 10)}`}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-5">
            <h3 className="font-semibold text-slate-900 mb-3">Recent Sales Challans</h3>
            {(!customer.challans || customer.challans.length === 0) ? (
              <EmptyState message="No challans for this customer yet." />
            ) : (
              <table className="w-full text-sm">
                <thead className="text-xs text-slate-400 uppercase">
                  <tr>
                    <th className="text-left py-1.5">Challan #</th>
                    <th className="text-left py-1.5">Qty</th>
                    <th className="text-left py-1.5">Status</th>
                    <th className="text-left py-1.5">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {customer.challans.map((ch) => (
                    <tr key={ch.id} className="border-t border-slate-100">
                      <td className="py-1.5">
                        <Link to={`/challans/${ch.id}`} className="text-blue-600 hover:underline">{ch.challanNumber}</Link>
                      </td>
                      <td className="py-1.5">{ch.totalQuantity}</td>
                      <td className="py-1.5">{ch.status}</td>
                      <td className="py-1.5">{new Date(ch.createdAt).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-slate-400">{label}</dt>
      <dd className="text-slate-700 text-right">{value}</dd>
    </div>
  );
}
