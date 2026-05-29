import { Switch, Route, Router as WouterRouter, useLocation, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useGetMe } from "@workspace/api-client-react";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";

import { Layout } from "@/components/Layout";
import Home from "@/pages/home";
import CaseDetail from "@/pages/case-detail";
import Battles from "@/pages/battles";
import CreateBattle from "@/pages/create-battle";
import BattleDetail from "@/pages/battle-detail";
import Market from "@/pages/market";
import Inventory from "@/pages/inventory";
import Skins from "@/pages/skins";
import Profile from "@/pages/profile";
import Login from "@/pages/login";
import Upgrade from "@/pages/upgrade";
import Admin from "@/pages/admin";
import Novelties from "@/pages/novelties";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, err: any) => {
        if (err?.response?.status === 401) return false;
        return failureCount < 2;
      },
    },
  },
});

function Router() {
  const [location] = useLocation();
  const isAuthRoute = location === "/login";
  const { data: me, isLoading, isError, error } = useGetMe({
    query: { retry: false, refetchOnWindowFocus: false },
  });
  const status = (error as any)?.response?.status;

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-muted-foreground">
        Loading…
      </div>
    );
  }

  if (isAuthRoute) {
    if (me) return <Redirect to="/" />;
    return <Login />;
  }

  if (!me || (isError && status === 401)) {
    return <Redirect to="/login" />;
  }

  return (
    <Layout>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/cases/:caseId" component={CaseDetail} />
        <Route path="/battles" component={Battles} />
        <Route path="/battles/new" component={CreateBattle} />
        <Route path="/battles/:battleId" component={BattleDetail} />
        <Route path="/market" component={Market} />
        <Route path="/inventory" component={Inventory} />
        <Route path="/upgrade" component={Upgrade} />
        <Route path="/skins" component={Skins} />
        <Route path="/profile" component={Profile} />
        <Route path="/novelties" component={Novelties} />
        <Route path="/admin" component={Admin} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
