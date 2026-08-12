import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { api, getErrorMessage } from "../api/client";
import type { Customer, Product } from "../types";
import { Card, PageHeader, Button, Select, Input, Label, ErrorBanner } from "../components/ui";

interface Line {
  productId: string;
  quantity: string;
}

export default function NewChallanPage() {
  const navigate = useNavigate();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [lines, setLines] = useState<Line[]>([{ productId: "", quantity: "1" }]);
  const [status, setStatus] = useState<"DRAFT" | "CONFIRMED">("DRAFT");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function load() {
      const [custRes, prodRes] = await Promise.all([
        api.get("/customers?limit=100"),
        api.get("/products?limit=100"),
      ]);
      setCustomers(custRes.data.data);
      setProducts(prodRes.data.data);
    }
    load();
  }, []);

  function updateLine(idx: number, field: keyof Line, value: string) {
    setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, [field]: value } : l)));
  }

  function addLine() {
    setLines((prev) => [...prev, { productId: "", quantity: "1" }]);
  }

  function removeLine(idx: number) {
    setLines((prev) => prev.filter((_, i) => i !== idx));
  }

  function productStock(id: string) {
    return products.find((p) => p.id === id)?.currentStock;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!customerId) {
      setError("Please select a customer");
      return;
    }
    const validLines = lines.filter((l) => l.productId && Number(l.quantity) > 0);
    if (validLines.length === 0) {
      setError("Add at least one product line with a valid quantity");
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post("/challans", {
        customerId,
        status,
        items: validLines.map((l) => ({ productId: l.productId, quantity: Number(l.quantity) })),
      });
      navigate(`/challans/${res.data.data.id}`);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  const total = lines.reduce((sum, l) => {
    const p = products.find((pr) => pr.id === l.productId);
    if (!p) return sum;
    return sum + Number(p.unitPrice) * Number(l.quantity || 0);
  }, 0);

  return (
    <div>
      <PageHeader title="New Sales Challan" subtitle="Select a customer, add products, and save as draft or confirm" />
      <Card className="p-6 max-w-3xl">
        <form onSubmit={handleSubmit} className="space-y-5">
          <ErrorBanner message={error} />

          <div>
            <Label>Customer *</Label>
            <Select required value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              <option value="">Select a customer...</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name}{c.businessName ? ` (${c.businessName})` : ""}</option>
              ))}
            </Select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <Label>Products *</Label>
              <button type="button" onClick={addLine} className="text-xs text-blue-600 hover:underline">+ Add line</button>
            </div>
            <div className="space-y-2">
              {lines.map((line, idx) => {
                const stock = productStock(line.productId);
                const insufficient = stock !== undefined && Number(line.quantity) > stock;
                return (
                  <div key={idx} className="flex gap-2 items-start">
                    <div className="flex-1">
                      <Select value={line.productId} onChange={(e) => updateLine(idx, "productId", e.target.value)}>
                        <option value="">Select product...</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>{p.name} ({p.sku}) — Stock: {p.currentStock}</option>
                        ))}
                      </Select>
                    </div>
                    <div className="w-28">
                      <Input
                        type="number"
                        min="1"
                        placeholder="Qty"
                        value={line.quantity}
                        onChange={(e) => updateLine(idx, "quantity", e.target.value)}
                        className={insufficient ? "border-red-400" : ""}
                      />
                    </div>
                    {lines.length > 1 && (
                      <button type="button" onClick={() => removeLine(idx)} className="text-slate-400 hover:text-red-500 px-2 py-2">×</button>
                    )}
                  </div>
                );
              })}
            </div>
            {lines.some((l) => {
              const stock = productStock(l.productId);
              return stock !== undefined && Number(l.quantity) > stock;
            }) && (
              <p className="text-xs text-red-500 mt-2">
                One or more lines exceed available stock. This is only enforced strictly if you confirm the challan now — drafts can be saved regardless.
              </p>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 pt-4">
            <div className="text-sm text-slate-500">
              Estimated total: <span className="font-semibold text-slate-800">₹{total.toFixed(2)}</span>
            </div>
          </div>

          <div>
            <Label>Save as *</Label>
            <div className="flex gap-3">
              <label className="flex items-center gap-2 text-sm">
                <input type="radio" checked={status === "DRAFT"} onChange={() => setStatus("DRAFT")} />
                Draft (no stock change)
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="radio" checked={status === "CONFIRMED"} onChange={() => setStatus("CONFIRMED")} />
                Confirmed (reduces stock immediately)
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => navigate("/challans")}>Cancel</Button>
            <Button type="submit" disabled={submitting}>{submitting ? "Saving..." : "Create Challan"}</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
