import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { api, getErrorMessage } from "../api/client";
import type { Challan } from "../types";
import { useAuth } from "../context/AuthContext";
import { Card, PageHeader, Badge, Button, ErrorBanner } from "../components/ui";

const statusTone: Record<string, "slate" | "green" | "amber" | "red"> = {
  DRAFT: "amber", CONFIRMED: "green", CANCELLED: "red",
};

export default function ChallanDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [challan, setChallan] = useState<Challan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updating, setUpdating] = useState(false);

  const canManage = user?.role === "ADMIN" || user?.role === "SALES" || user?.role === "WAREHOUSE";

  async function load() {
    setLoading(true);
    try {
      const res = await api.get(`/challans/${id}`);
      setChallan(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [id]);

  async function updateStatus(newStatus: string) {
    setError("");
    setUpdating(true);
    try {
      await api.patch(`/challans/${id}/status`, { status: newStatus });
      load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setUpdating(false);
    }
  }

  if (loading) return <div className="text-slate-400 text-sm">Loading...</div>;
  if (!challan) return <div className="text-slate-400 text-sm">Challan not found.</div>;

  const total = challan.items.reduce((sum, i) => sum + Number(i.lineTotal), 0);

  return (
    <div>
      <Link to="/challans" className="text-sm text-blue-600 hover:underline mb-3 inline-block">← Back to challans</Link>
      <PageHeader
        title={challan.challanNumber}
        subtitle={`Customer: ${challan.customer?.name || "—"}`}
        action={<Badge tone={statusTone[challan.status]}>{challan.status}</Badge>}
      />
      <ErrorBanner message={error} />

      <Card className="p-5 mb-6">
        <table className="w-full text-sm">
          <thead className="text-xs text-slate-400 uppercase">
            <tr>
              <th className="text-left py-2">Product</th>
              <th className="text-left py-2">SKU</th>
              <th className="text-right py-2">Unit Price</th>
              <th className="text-right py-2">Qty</th>
              <th className="text-right py-2">Line Total</th>
            </tr>
          </thead>
          <tbody>
            {challan.items.map((item) => (
              <tr key={item.id} className="border-t border-slate-100">
                <td className="py-2">{item.productNameSnap}</td>
                <td className="py-2 text-slate-500">{item.productSkuSnap}</td>
                <td className="py-2 text-right">₹{Number(item.unitPriceSnap).toFixed(2)}</td>
                <td className="py-2 text-right">{item.quantity}</td>
                <td className="py-2 text-right">₹{Number(item.lineTotal).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-slate-200 font-semibold">
              <td colSpan={4} className="py-2 text-right">Total</td>
              <td className="py-2 text-right">₹{total.toFixed(2)}</td>
            </tr>
          </tfoot>
        </table>
      </Card>

      {canManage && (
        <Card className="p-5">
          <h3 className="font-semibold text-slate-900 mb-3">Status Actions</h3>
          <div className="flex gap-3">
            {challan.status === "DRAFT" && (
              <>
                <Button disabled={updating} onClick={() => updateStatus("CONFIRMED")}>
                  Confirm Challan (reduces stock)
                </Button>
                <Button variant="danger" disabled={updating} onClick={() => updateStatus("CANCELLED")}>
                  Cancel Challan
                </Button>
              </>
            )}
            {challan.status === "CONFIRMED" && (
              <Button variant="danger" disabled={updating} onClick={() => updateStatus("CANCELLED")}>
                Cancel Challan (restores stock)
              </Button>
            )}
            {challan.status === "CANCELLED" && (
              <p className="text-sm text-slate-400">This challan is cancelled. No further actions available.</p>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
