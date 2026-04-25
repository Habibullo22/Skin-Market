import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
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

const queryClient = new QueryClient();

function Router() {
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
        <Route path="/skins" component={Skins} />
        <Route path="/profile" component={Profile} />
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
