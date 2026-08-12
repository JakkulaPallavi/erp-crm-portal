import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { api, getErrorMessage } from "../api/client";
import type { Product } from "../types";
import { useAuth } from "../context/AuthContext";
import {
  Card, PageHeader, Button, Input, Select, Label,
  Badge, Modal, ErrorBanner, EmptyState,
} from "../components/ui";

const emptyForm = { name: "", sku: "", category: "", unitPrice: "", currentStock: "0", minStockAlert: "0", location: "" };
const emptyMovement = { quantity: "", movementType: "IN", reason: "" };

export default function ProductsPage() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(params.get("lowStock") === "true");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<any>(emptyForm);
  const [error, setError] = useState("");

  const [movementProduct, setMovementProduct] = useState<Product | null>(null);
  const [movementForm, setMovementForm] = useState<any>(emptyMovement);
  const [movementError, setMovementError] = useState("");

  const canManage = user?.role === "ADMIN" || user?.role === "WAREHOUSE";

  async function load() {
    setLoading(true);
    try {
      const query = new URLSearchParams();
      if (search) query.set("search", search);
      if (lowStockOnly) query.set("lowStock", "true");
      query.set("page", String(page));
      query.set("limit", "10");
      const res = await api.get(`/products?${query.toString()}`);
      setProducts(res.data.data);
      setTotal(res.data.pagination.total);
      setTotalPages(res.data.pagination.totalPages);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [search, lowStockOnly, page]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setError("");
    setShowModal(true);
  }

  function openEdit(p: Product) {
    setEditing(p);
    setForm({
      name: p.name, sku: p.sku, category: p.category || "", unitPrice: String(p.unitPrice),
      currentStock: String(p.currentStock), minStockAlert: String(p.minStockAlert), location: p.location || "",
    });
    setError("");
    setShowModal(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      const payload = {
        name: form.name, sku: form.sku, category: form.category || undefined,
        unitPrice: Number(form.unitPrice), minStockAlert: Number(form.minStockAlert),
        location: form.location || undefined,
        ...(editing ? {} : { currentStock: Number(form.currentStock) }),
      };
      if (editing) {
        await api.put(`/products/${editing.id}`, payload);
      } else {
        await api.post("/products", payload);
      }
      setShowModal(false);
      load();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  function openMovement(p: Product) {
    setMovementProduct(p);
    setMovementForm(emptyMovement);
    setMovementError("");
  }

  async function handleMovementSubmit(e: FormEvent) {
    e.preventDefault();
    setMovementError("");
    try {
      await api.post(`/products/${movementProduct!.id}/stock-movements`, {
        quantity: Number(movementForm.quantity),
        movementType: movementForm.movementType,
        reason: movementForm.reason || undefined,
      });
      setMovementProduct(null);
      load();
    } catch (err) {
      setMovementError(getErrorMessage(err));
    }
  }

  return (
    <div>
      <PageHeader
        title="Products & Inventory"
        subtitle={`${total} product${total === 1 ? "" : "s"}`}
        action={canManage && <Button onClick={openCreate}>+ Add Product</Button>}
      />

      <div className="flex flex-wrap gap-3 mb-4 items-center">
        <Input
          placeholder="Search by name or SKU..."
          value={search}
          onChange={(e) => { setPage(1); setSearch(e.target.value); }}
          className="max-w-xs"
        />
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={lowStockOnly} onChange={(e) => { setPage(1); setLowStockOnly(e.target.checked); }} />
          Low stock only
        </label>
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-slate-400 text-sm">Loading...</div>
        ) : products.length === 0 ? (
          <EmptyState message="No products found." />
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wide">
              <tr>
                <th className="text-left px-4 py-3">Product</th>
                <th className="text-left px-4 py-3">SKU</th>
                <th className="text-left px-4 py-3">Category</th>
                <th className="text-left px-4 py-3">Price</th>
                <th className="text-left px-4 py-3">Stock</th>
                <th className="text-left px-4 py-3">Location</th>
                <th className="text-right px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const low = p.currentStock <= p.minStockAlert;
                return (
                  <tr key={p.id} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-800">{p.name}</td>
                    <td className="px-4 py-3 text-slate-500">{p.sku}</td>
                    <td className="px-4 py-3">{p.category || "—"}</td>
                    <td className="px-4 py-3">₹{Number(p.unitPrice).toFixed(2)}</td>
                    <td className="px-4 py-3">
                      <Badge tone={low ? "red" : "green"}>{p.currentStock} in stock</Badge>
                      {low && <div className="text-xs text-red-500 mt-0.5">Below min ({p.minStockAlert})</div>}
                    </td>
                    <td className="px-4 py-3">{p.location || "—"}</td>
                    <td className="px-4 py-3 text-right space-x-2">
                      {canManage && (
                        <>
                          <button onClick={() => openMovement(p)} className="text-blue-600 hover:underline text-xs">Stock In/Out</button>
                          <button onClick={() => openEdit(p)} className="text-slate-500 hover:underline text-xs">Edit</button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>

      {totalPages > 1 && (
        <div className="flex justify-center gap-2 mt-4">
          <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</Button>
          <span className="px-3 py-2 text-sm text-slate-500">Page {page} of {totalPages}</span>
          <Button variant="secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
        </div>
      )}

      <Modal open={showModal} onClose={() => setShowModal(false)} title={editing ? "Edit Product" : "Add Product"}>
        <form onSubmit={handleSubmit} className="space-y-3">
          <ErrorBanner message={error} />
          <div>
            <Label>Product Name *</Label>
            <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>SKU / Code *</Label>
              <Input required disabled={!!editing} value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
            </div>
            <div>
              <Label>Category</Label>
              <Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Unit Price *</Label>
              <Input required type="number" step="0.01" min="0" value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: e.target.value })} />
            </div>
            <div>
              <Label>Min Stock Alert *</Label>
              <Input required type="number" min="0" value={form.minStockAlert} onChange={(e) => setForm({ ...form, minStockAlert: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {!editing && (
              <div>
                <Label>Initial Stock</Label>
                <Input type="number" min="0" value={form.currentStock} onChange={(e) => setForm({ ...form, currentStock: e.target.value })} />
              </div>
            )}
            <div>
              <Label>Location / Warehouse</Label>
              <Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit">{editing ? "Save Changes" : "Add Product"}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={!!movementProduct} onClose={() => setMovementProduct(null)} title={`Stock Movement · ${movementProduct?.name || ""}`}>
        <form onSubmit={handleMovementSubmit} className="space-y-3">
          <ErrorBanner message={movementError} />
          <p className="text-sm text-slate-500">Current stock: <strong>{movementProduct?.currentStock}</strong></p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Movement Type *</Label>
              <Select required value={movementForm.movementType} onChange={(e) => setMovementForm({ ...movementForm, movementType: e.target.value })}>
                <option value="IN">Stock IN</option>
                <option value="OUT">Stock OUT</option>
              </Select>
            </div>
            <div>
              <Label>Quantity *</Label>
              <Input required type="number" min="1" value={movementForm.quantity} onChange={(e) => setMovementForm({ ...movementForm, quantity: e.target.value })} />
            </div>
          </div>
          <div>
            <Label>Reason</Label>
            <Input placeholder="e.g. Purchase order received, damaged goods, etc." value={movementForm.reason} onChange={(e) => setMovementForm({ ...movementForm, reason: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setMovementProduct(null)}>Cancel</Button>
            <Button type="submit">Record Movement</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
