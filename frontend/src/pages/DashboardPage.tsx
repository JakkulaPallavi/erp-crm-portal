import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { Card, PageHeader, Badge } from "../components/ui";
import { useAuth } from "../context/AuthContext";

interface Stats {
  totalCustomers: number;
  leadCustomers: number;
  totalProducts: number;
  lowStockProducts: number;
  draftChallans: number;
  confirmedChallans: number;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [customersRes, leadsRes, productsRes, lowStockRes, draftRes, confirmedRes] =
          await Promise.all([
            api.get("/customers?limit=1"),
            api.get("/customers?status=LEAD&limit=1"),
            api.get("/products?limit=1"),
            api.get("/products?lowStock=true&limit=100"),
            api.get("/challans?status=DRAFT&limit=1"),
            api.get("/challans?status=CONFIRMED&limit=1"),
          ]);
        setStats({
          totalCustomers: customersRes.data.pagination.total,
          leadCustomers: leadsRes.data.pagination.total,
          totalProducts: productsRes.data.pagination.total,
          lowStockProducts: lowStockRes.data.data.length,
          draftChallans: draftRes.data.pagination.total,
          confirmedChallans: confirmedRes.data.pagination.total,
        });
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const cards = [
    { label: "Total Customers", value: stats?.totalCustomers, to: "/customers", tone: "blue" as const },
    { label: "Leads to Follow Up", value: stats?.leadCustomers, to: "/customers?status=LEAD", tone: "amber" as const },
    { label: "Total Products", value: stats?.totalProducts, to: "/products", tone: "slate" as const },
    { label: "Low Stock Alerts", value: stats?.lowStockProducts, to: "/products?lowStock=true", tone: "red" as const },
    { label: "Draft Challans", value: stats?.draftChallans, to: "/challans?status=DRAFT", tone: "slate" as const },
    { label: "Confirmed Challans", value: stats?.confirmedChallans, to: "/challans?status=CONFIRMED", tone: "green" as const },
  ];

  return (
    <div>
      <PageHeader title={`Welcome, ${user?.name || ""}`} subtitle={`Logged in as ${user?.role}`} />
      {loading ? (
        <div className="text-slate-400 text-sm">Loading dashboard...</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {cards.map((c) => (
            <Link key={c.label} to={c.to}>
              <Card className="p-5 hover:shadow-md transition-shadow cursor-pointer">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-500">{c.label}</span>
                  <Badge tone={c.tone}>{c.value ?? 0}</Badge>
                </div>
                <div className="text-3xl font-bold text-slate-900 mt-2">{c.value ?? 0}</div>
              </Card>
            </Link>
          ))}
        </div>
      )}

      <Card className="mt-6 p-5">
        <h3 className="font-semibold text-slate-900 mb-2">Quick actions</h3>
        <div className="flex flex-wrap gap-3 text-sm">
          <Link to="/customers" className="text-blue-600 hover:underline">+ Add a customer</Link>
          <Link to="/products" className="text-blue-600 hover:underline">+ Add a product</Link>
          <Link to="/challans" className="text-blue-600 hover:underline">+ Create a sales challan</Link>
        </div>
      </Card>
    </div>
  );
}
