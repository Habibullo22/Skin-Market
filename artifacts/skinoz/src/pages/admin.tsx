import { useState } from "react";
import { useLocation } from "wouter";
import {
  useGetMe,
  useAdminGetStats,
  useAdminListUsers,
  useAdminUpdateUser,
  useListCases,
  useAdminUpdateCase,
  useAdminListWithdrawals,
  useAdminUpdateWithdrawal,
  useAdminListDeposits,
  useAdminUpdateDeposit,
  getAdminListUsersQueryKey,
  getListCasesQueryKey,
  getAdminGetStatsQueryKey,
  getAdminListWithdrawalsQueryKey,
  getAdminListDepositsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { Switch } from "../components/ui/switch";
import { useToast } from "../hooks/use-toast";
import { formatCoins } from "../lib/utils";
import {
  Shield,
  Users,
  Package as PackageIcon,
  Coins as CoinsIcon,
  TrendingUp,
  ExternalLink,
  CheckCircle,
  XCircle,
  Eye,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../components/ui/dialog";

function StatCard({ label, value, icon }: { label: string; value: string | number; icon: React.ReactNode }) {
  return (
    <div className="bg-card border border-border rounded-lg p-4 flex items-center gap-3">
      <div className="w-10 h-10 rounded-md bg-primary/20 text-primary flex items-center justify-center shrink-0">
        {icon}
      </div>
      <div>
        <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
        <div className="text-xl font-black">{value}</div>
      </div>
    </div>
  );
}

export default function Admin() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: me, isLoading } = useGetMe();
  const [userSearch, setUserSearch] = useState("");
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);

  const { data: stats } = useAdminGetStats({ query: { enabled: !!me?.isAdmin } });
  const { data: users = [] } = useAdminListUsers({ q: userSearch || undefined }, { query: { enabled: !!me?.isAdmin } });
  const { data: cases = [] } = useListCases({ query: { enabled: !!me?.isAdmin } });
  const { data: withdrawals = [] } = useAdminListWithdrawals({}, { query: { enabled: !!me?.isAdmin, refetchInterval: 10000 } });
  const { data: deposits = [] } = useAdminListDeposits({}, { query: { enabled: !!me?.isAdmin, refetchInterval: 8000 } });

  const updateUser = useAdminUpdateUser();
  const updateCase = useAdminUpdateCase();
  const updateWithdrawal = useAdminUpdateWithdrawal();
  const updateDeposit = useAdminUpdateDeposit();

  if (isLoading) return <div className="text-center py-12">Loading…</div>;
  if (!me) { setLocation("/login"); return null; }
  if (!me.isAdmin) {
    return (
      <div className="max-w-md mx-auto bg-card border border-border rounded-lg p-8 text-center">
        <Shield className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
        <h1 className="text-2xl font-black mb-2">Access denied</h1>
        <p className="text-muted-foreground">You need admin privileges to view this page.</p>
      </div>
    );
  }

  const refreshUsers = () => {
    queryClient.invalidateQueries({ queryKey: getAdminListUsersQueryKey() });
    queryClient.invalidateQueries({ queryKey: getAdminGetStatsQueryKey() });
  };
  const refreshCases = () => queryClient.invalidateQueries({ queryKey: getListCasesQueryKey() });
  const refreshWithdrawals = () => queryClient.invalidateQueries({ queryKey: getAdminListWithdrawalsQueryKey() });
  const refreshDeposits = () => queryClient.invalidateQueries({ queryKey: getAdminListDepositsQueryKey() });

  const handleAddCoins = (id: string, current: number, delta: number) => {
    updateUser.mutate({ id, data: { balance: current + delta } }, { onSuccess: () => { toast({ title: "Balance updated" }); refreshUsers(); } });
  };
  const handleSetBalance = (id: string, value: string) => {
    const balance = Number(value);
    if (!Number.isFinite(balance) || balance < 0) return;
    updateUser.mutate({ id, data: { balance } }, { onSuccess: () => refreshUsers() });
  };
  const handleToggleAdmin = (id: string, isAdmin: boolean) => {
    updateUser.mutate({ id, data: { isAdmin } }, { onSuccess: () => { toast({ title: isAdmin ? "Promoted to admin" : "Removed admin" }); refreshUsers(); } });
  };
  const handleToggleBan = (id: string, isBanned: boolean) => {
    updateUser.mutate({ id, data: { isBanned } }, { onSuccess: () => { toast({ title: isBanned ? "User banned" : "User unbanned" }); refreshUsers(); } });
  };
  const handleCasePrice = (id: string, value: string) => {
    const price = Number(value);
    if (!Number.isFinite(price) || price < 0) return;
    updateCase.mutate({ id, data: { price } }, { onSuccess: () => { toast({ title: "Case price updated" }); refreshCases(); } });
  };
  const handleCaseTag = (id: string, tag: string) => {
    updateCase.mutate({ id, data: { tag: tag.trim() || null } as any }, { onSuccess: () => { toast({ title: "Case tag updated" }); refreshCases(); } });
  };
  const handleWithdrawalStatus = (id: string, status: string) => {
    updateWithdrawal.mutate({ id, data: { status } }, { onSuccess: () => { toast({ title: `Withdrawal marked as ${status}` }); refreshWithdrawals(); } });
  };
  const handleDepositStatus = (id: string, status: "approved" | "rejected") => {
    updateDeposit.mutate(
      { id, data: { status } },
      {
        onSuccess: () => {
          toast({ title: status === "approved" ? "Deposit approved — balance credited!" : "Deposit rejected" });
          refreshDeposits();
          refreshUsers();
        },
      },
    );
  };

  const statusColor = (s: string) => {
    if (s === "sent" || s === "approved") return "text-green-400";
    if (s === "rejected") return "text-red-400";
    return "text-yellow-400";
  };

  const pendingDeposits = deposits.filter((d) => d.status === "pending").length;
  const pendingWithdrawals = withdrawals.filter((w) => w.status === "pending").length;

  return (
    <div className="max-w-7xl mx-auto w-full flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <Shield className="w-8 h-8 text-primary" />
        <h1 className="text-3xl font-black uppercase tracking-wider">Admin Panel</h1>
      </div>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <StatCard label="Real users" value={stats.totalRealUsers} icon={<Users className="w-5 h-5" />} />
          <StatCard label="Bots" value={stats.totalUsers - stats.totalRealUsers} icon={<Users className="w-5 h-5" />} />
          <StatCard label="Cases opened" value={stats.totalCasesOpened} icon={<PackageIcon className="w-5 h-5" />} />
          <StatCard label="Battles played" value={stats.totalBattlesPlayed} icon={<TrendingUp className="w-5 h-5" />} />
          <StatCard label="Coins out" value={formatCoins(stats.totalCoinsCirculating)} icon={<CoinsIcon className="w-5 h-5" />} />
          <StatCard label="Inventory" value={formatCoins(stats.totalInventoryValue)} icon={<PackageIcon className="w-5 h-5" />} />
        </div>
      )}

      <Tabs defaultValue="deposits" className="w-full">
        <TabsList className="flex-wrap h-auto gap-1">
          <TabsTrigger value="deposits">
            Deposits
            {pendingDeposits > 0 && (
              <span className="ml-2 bg-green-500 text-white text-xs rounded-full px-2 py-0.5">{pendingDeposits}</span>
            )}
          </TabsTrigger>
          <TabsTrigger value="withdrawals">
            Withdrawals
            {pendingWithdrawals > 0 && (
              <span className="ml-2 bg-red-500 text-white text-xs rounded-full px-2 py-0.5">{pendingWithdrawals}</span>
            )}
          </TabsTrigger>
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="cases">Cases</TabsTrigger>
        </TabsList>

        {/* Deposits Tab */}
        <TabsContent value="deposits" className="mt-4">
          <div className="bg-card border border-border rounded-lg p-4 overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Receipt</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Requested</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {deposits.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell className="font-semibold">{d.username}</TableCell>
                    <TableCell>
                      <span className="uppercase font-bold text-sm bg-secondary px-2 py-0.5 rounded">{d.method}</span>
                    </TableCell>
                    <TableCell className="text-green-400 font-bold">{Number(d.amount).toLocaleString()} UZS</TableCell>
                    <TableCell>
                      {d.receipt ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setReceiptPreview(d.receipt!)}
                          className="gap-1.5"
                        >
                          <Eye className="w-3.5 h-3.5" /> View
                        </Button>
                      ) : (
                        <span className="text-muted-foreground text-xs">No receipt</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className={`font-semibold text-sm capitalize ${statusColor(d.status)}`}>{d.status}</span>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(d.requestedAt).toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right">
                      {d.status === "pending" && (
                        <div className="flex gap-2 justify-end">
                          <Button
                            size="sm"
                            className="bg-green-600 hover:bg-green-700 text-white gap-1.5"
                            onClick={() => handleDepositStatus(d.id, "approved")}
                            disabled={updateDeposit.isPending}
                          >
                            <CheckCircle className="w-3.5 h-3.5" /> Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            className="gap-1.5"
                            onClick={() => handleDepositStatus(d.id, "rejected")}
                            disabled={updateDeposit.isPending}
                          >
                            <XCircle className="w-3.5 h-3.5" /> Reject
                          </Button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {deposits.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                      No deposit requests yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* Withdrawals Tab */}
        <TabsContent value="withdrawals" className="mt-4">
          <div className="bg-card border border-border rounded-lg p-4 overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Item</TableHead>
                  <TableHead>Value</TableHead>
                  <TableHead>Trade Link</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Requested</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {withdrawals.map((w) => (
                  <TableRow key={w.id}>
                    <TableCell className="font-semibold">{w.username}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <img src={w.skinImage} alt={w.skinName} className="w-10 h-10 object-contain shrink-0" />
                        <span className="text-sm">{w.skinName}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-yellow-400 font-semibold">{formatCoins(w.skinPrice)}</TableCell>
                    <TableCell>
                      <a href={w.tradeLink} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-primary hover:underline text-xs">
                        <ExternalLink className="w-3 h-3" /> Open Link
                      </a>
                    </TableCell>
                    <TableCell>
                      <span className={`font-semibold text-sm capitalize ${statusColor(w.status)}`}>{w.status}</span>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{new Date(w.requestedAt).toLocaleString()}</TableCell>
                    <TableCell className="text-right">
                      {w.status === "pending" && (
                        <div className="flex gap-2 justify-end">
                          <Button size="sm" className="bg-green-600 hover:bg-green-700 text-white" onClick={() => handleWithdrawalStatus(w.id, "sent")} disabled={updateWithdrawal.isPending}>Mark Sent</Button>
                          <Button size="sm" variant="destructive" onClick={() => handleWithdrawalStatus(w.id, "rejected")} disabled={updateWithdrawal.isPending}>Reject</Button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {withdrawals.length === 0 && (
                  <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-8">No withdrawal requests yet.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* Users Tab */}
        <TabsContent value="users" className="mt-4">
          <div className="bg-card border border-border rounded-lg p-4">
            <div className="mb-4">
              <Input placeholder="Search by username…" value={userSearch} onChange={(e) => setUserSearch(e.target.value)} className="max-w-sm" />
            </div>
            <div className="overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Balance</TableHead>
                    <TableHead>Total winnings</TableHead>
                    <TableHead>Admin</TableHead>
                    <TableHead>Banned</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <img src={u.avatar} alt={u.username} className="w-8 h-8 rounded-md bg-secondary shrink-0" />
                          <div>
                            <div className="font-semibold">{u.username}</div>
                            <div className="text-xs text-muted-foreground">{u.id.slice(0, 8)}…</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Input type="number" defaultValue={u.balance} className="w-28" onBlur={(e) => { if (Number(e.target.value) !== u.balance) handleSetBalance(u.id, e.target.value); }} />
                      </TableCell>
                      <TableCell className="text-yellow-500 font-semibold">{formatCoins(u.totalWinnings)}</TableCell>
                      <TableCell><Switch checked={u.isAdmin} onCheckedChange={(v) => handleToggleAdmin(u.id, v)} disabled={u.id === me.id && u.isAdmin} /></TableCell>
                      <TableCell><Switch checked={u.isBanned} onCheckedChange={(v) => handleToggleBan(u.id, v)} disabled={u.id === me.id} /></TableCell>
                      <TableCell className="text-right"><Button variant="outline" size="sm" onClick={() => handleAddCoins(u.id, u.balance, 1000)}>+1k</Button></TableCell>
                    </TableRow>
                  ))}
                  {users.length === 0 && (
                    <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-6">No users found.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </TabsContent>

        {/* Cases Tab */}
        <TabsContent value="cases" className="mt-4">
          <div className="bg-card border border-border rounded-lg p-4 overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Case</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Highest value</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>Tag</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cases.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <img src={c.image} alt={c.name} className="w-10 h-10 object-contain shrink-0" />
                        <span className="font-semibold">{c.name}</span>
                      </div>
                    </TableCell>
                    <TableCell>{c.itemCount}</TableCell>
                    <TableCell>{formatCoins(c.highestValue)}</TableCell>
                    <TableCell>
                      <Input type="number" defaultValue={c.price} className="w-24" onBlur={(e) => { if (Number(e.target.value) !== c.price) handleCasePrice(c.id, e.target.value); }} />
                    </TableCell>
                    <TableCell>
                      <Input type="text" defaultValue={c.tag ?? ""} placeholder="NEW / HOT / FREE" className="w-32" onBlur={(e) => { if ((e.target.value ?? "") !== (c.tag ?? "")) handleCaseTag(c.id, e.target.value); }} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>

      {/* Receipt Preview Dialog */}
      <Dialog open={!!receiptPreview} onOpenChange={() => setReceiptPreview(null)}>
        <DialogContent className="max-w-2xl bg-card border-border">
          <DialogHeader>
            <DialogTitle>Payment Receipt</DialogTitle>
          </DialogHeader>
          {receiptPreview && (
            <img src={receiptPreview} alt="receipt" className="w-full rounded-lg object-contain max-h-[70vh]" />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
