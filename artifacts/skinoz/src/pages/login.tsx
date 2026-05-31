import { useState } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useRegister,
  useLogin,
  getGetMeQueryKey,
} from "@workspace/api-client-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { useToast } from "../hooks/use-toast";
import { LogIn, UserPlus } from "lucide-react";

export default function Login() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const register = useRegister();
  const login = useLogin();
  const isPending = register.isPending || login.isPending;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (username.trim().length < 3 || password.length < 6) {
      toast({
        title: "Invalid input",
        description: "Username must be at least 3 characters and password at least 6.",
        variant: "destructive",
      });
      return;
    }
    const onSuccess = () => {
      queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
      toast({
        title: mode === "login" ? "Welcome back!" : "Account created!",
        description: mode === "register" ? "Welcome to Skinoz! Deposit funds to start playing." : "",
      });
      setLocation("/");
    };
    const onError = (err: any) => {
      const msg = err?.response?.data?.error || "Something went wrong";
      toast({ title: "Failed", description: msg, variant: "destructive" });
    };
    if (mode === "login") {
      login.mutate({ data: { username: username.trim(), password } }, { onSuccess, onError });
    } else {
      register.mutate({ data: { username: username.trim(), password } }, { onSuccess, onError });
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-card border border-border rounded-lg p-8 shadow-2xl">
        <div className="flex flex-col items-center mb-6">
          <span className="text-4xl font-black tracking-tighter text-primary drop-shadow-[0_0_15px_rgba(235,75,75,0.6)] mb-2">
            SKINOZ
          </span>
          <p className="text-sm text-muted-foreground">
            {mode === "login" ? "Sign in to your account" : "Create a new account"}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="username">Username</Label>
            <Input
              id="username"
              placeholder="player_one"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              maxLength={20}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              placeholder="••••••••"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <Button
            type="submit"
            disabled={isPending}
            className="w-full h-12 text-base font-bold bg-primary hover:bg-primary/90 text-white border-none shadow-[0_0_20px_rgba(235,75,75,0.4)]"
          >
            {mode === "login" ? (
              <>
                <LogIn className="w-5 h-5 mr-2" /> SIGN IN
              </>
            ) : (
              <>
                <UserPlus className="w-5 h-5 mr-2" /> CREATE ACCOUNT
              </>
            )}
          </Button>
        </form>

        <div className="mt-6 text-center text-sm">
          {mode === "login" ? (
            <>
              No account?{" "}
              <button
                type="button"
                className="text-primary hover:underline font-semibold"
                onClick={() => setMode("register")}
              >
                Register
              </button>
            </>
          ) : (
            <>
              Already have one?{" "}
              <button
                type="button"
                className="text-primary hover:underline font-semibold"
                onClick={() => setMode("login")}
              >
                Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
