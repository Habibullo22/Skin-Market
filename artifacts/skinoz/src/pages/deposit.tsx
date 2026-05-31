import { useState, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle, CreditCard, Upload, ArrowLeft, Coins } from "lucide-react";
import { useToast } from "../hooks/use-toast";

const CARD_NUMBER = "9860 6067 5024 7151";
const BANK_NAME = "Hamkorbank";

const METHODS = [
  { id: "humo", label: "HUMO", color: "from-green-600 to-green-800", icon: "🟢" },
  { id: "uzcard", label: "UzCard", color: "from-blue-600 to-blue-800", icon: "🔵" },
  { id: "visa", label: "Visa", color: "from-yellow-500 to-orange-600", icon: "💳" },
] as const;

type Method = (typeof METHODS)[number]["id"];
type Step = "method" | "amount" | "payment" | "receipt" | "success";

export default function Deposit() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [step, setStep] = useState<Step>("method");
  const [method, setMethod] = useState<Method | null>(null);
  const [amount, setAmount] = useState("");
  const [receipt, setReceipt] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleMethodSelect = (m: Method) => {
    setMethod(m);
    setStep("amount");
  };

  const handleAmountContinue = () => {
    const n = Number(amount.replace(/\D/g, ""));
    if (!n || n < 10000) {
      toast({ title: "Minimum deposit is 10,000 UZS", variant: "destructive" });
      return;
    }
    setAmount(String(n));
    setStep("payment");
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setReceipt(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/me/deposit-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ amount: Number(amount), method, receipt }),
      });
      if (!res.ok) throw new Error("Failed");
      setStep("success");
    } catch {
      toast({ title: "Failed to submit request", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const formatAmount = (v: string) => Number(v).toLocaleString("uz-UZ");

  return (
    <div className="max-w-lg mx-auto w-full flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <Coins className="w-8 h-8 text-green-400" />
        <h1 className="text-3xl font-black uppercase tracking-wider">{t("deposit.title")}</h1>
      </div>

      <AnimatePresence mode="wait">
        {/* Step 1: Choose method */}
        {step === "method" && (
          <motion.div key="method" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
            <p className="text-muted-foreground mb-6">{t("deposit.subtitle")}</p>
            <div className="flex flex-col gap-4">
              {METHODS.map((m) => (
                <button
                  key={m.id}
                  onClick={() => handleMethodSelect(m.id)}
                  className={`w-full bg-gradient-to-r ${m.color} text-white rounded-xl p-5 flex items-center gap-4 hover:scale-[1.02] transition-all duration-200 shadow-lg`}
                >
                  <span className="text-3xl">{m.icon}</span>
                  <span className="text-xl font-black tracking-wider">{m.label}</span>
                </button>
              ))}
            </div>
          </motion.div>
        )}

        {/* Step 2: Enter amount */}
        {step === "amount" && (
          <motion.div key="amount" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="flex flex-col gap-6">
            <button onClick={() => setStep("method")} className="flex items-center gap-2 text-muted-foreground hover:text-foreground">
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            <div className="bg-card border border-border rounded-xl p-6 flex flex-col gap-5">
              <div className="flex items-center gap-3">
                <span className="text-2xl">{METHODS.find(m => m.id === method)?.icon}</span>
                <span className="text-xl font-bold">{method?.toUpperCase()}</span>
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-sm font-bold text-muted-foreground">{t("deposit.amount")}</label>
                <Input
                  type="number"
                  placeholder={t("deposit.amountPlaceholder")}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="text-xl font-bold h-14 text-center"
                  autoFocus
                />
                <div className="grid grid-cols-3 gap-2 mt-2">
                  {[50000, 100000, 500000].map((v) => (
                    <button
                      key={v}
                      onClick={() => setAmount(String(v))}
                      className="bg-secondary hover:bg-secondary/80 border border-border rounded-lg py-2 text-sm font-bold transition-colors"
                    >
                      {v.toLocaleString()}
                    </button>
                  ))}
                </div>
              </div>
              <Button size="lg" className="w-full font-bold text-lg" onClick={handleAmountContinue}>
                {t("deposit.continue")}
              </Button>
            </div>
          </motion.div>
        )}

        {/* Step 3: Payment details */}
        {step === "payment" && (
          <motion.div key="payment" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="flex flex-col gap-6">
            <button onClick={() => setStep("amount")} className="flex items-center gap-2 text-muted-foreground hover:text-foreground">
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            <div className="bg-card border border-border rounded-xl p-6 flex flex-col gap-6">
              <h2 className="text-xl font-bold">{t("deposit.paymentDetails")}</h2>
              {/* Card visual */}
              <div className={`bg-gradient-to-br ${METHODS.find(m => m.id === method)?.color} rounded-2xl p-6 text-white shadow-2xl`}>
                <div className="flex items-center justify-between mb-8">
                  <CreditCard className="w-8 h-8" />
                  <span className="font-bold text-lg">{BANK_NAME}</span>
                </div>
                <div className="text-2xl font-mono font-bold tracking-widest mb-4">{CARD_NUMBER}</div>
                <div className="flex justify-between items-end">
                  <div>
                    <div className="text-xs opacity-70">Amount</div>
                    <div className="text-2xl font-black">{formatAmount(amount)} UZS</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs opacity-70">{method?.toUpperCase()}</div>
                  </div>
                </div>
              </div>
              <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-4 text-sm text-blue-300">
                {t("deposit.instructions")}
              </div>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="bg-secondary/50 rounded-lg p-3">
                  <div className="text-muted-foreground">{t("deposit.cardNumber")}</div>
                  <div className="font-mono font-bold">{CARD_NUMBER}</div>
                </div>
                <div className="bg-secondary/50 rounded-lg p-3">
                  <div className="text-muted-foreground">{t("deposit.amountLabel")}</div>
                  <div className="font-bold">{formatAmount(amount)} UZS</div>
                </div>
              </div>
              <Button size="lg" className="w-full font-bold bg-green-600 hover:bg-green-700 text-white" onClick={() => setStep("receipt")}>
                {t("deposit.iPaid")}
              </Button>
            </div>
          </motion.div>
        )}

        {/* Step 4: Upload receipt */}
        {step === "receipt" && (
          <motion.div key="receipt" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="flex flex-col gap-6">
            <button onClick={() => setStep("payment")} className="flex items-center gap-2 text-muted-foreground hover:text-foreground">
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            <div className="bg-card border border-border rounded-xl p-6 flex flex-col gap-6">
              <h2 className="text-xl font-bold">{t("deposit.uploadReceipt")}</h2>
              <p className="text-muted-foreground text-sm">{t("deposit.uploadHint")}</p>
              <div
                className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer hover:border-primary transition-colors ${receipt ? "border-green-500 bg-green-500/10" : "border-border"}`}
                onClick={() => fileRef.current?.click()}
              >
                {receipt ? (
                  <div className="flex flex-col items-center gap-3">
                    <CheckCircle className="w-12 h-12 text-green-400" />
                    <p className="font-bold text-green-400">Screenshot uploaded!</p>
                    <img src={receipt} alt="receipt" className="max-h-40 rounded-lg object-contain" />
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-3 text-muted-foreground">
                    <Upload className="w-12 h-12" />
                    <p className="font-medium">Click to upload screenshot</p>
                    <p className="text-xs">PNG, JPG up to 5MB</p>
                  </div>
                )}
              </div>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
              <Button
                size="lg"
                className="w-full font-bold bg-green-600 hover:bg-green-700 text-white"
                onClick={handleSubmit}
                disabled={submitting}
              >
                {submitting ? t("deposit.submitting") : t("deposit.iPaid")}
              </Button>
              <p className="text-xs text-muted-foreground text-center">
                You can also submit without a screenshot — admin will verify manually.
              </p>
            </div>
          </motion.div>
        )}

        {/* Step 5: Success */}
        {step === "success" && (
          <motion.div key="success" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center gap-6 text-center py-12">
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.2, type: "spring" }}>
              <CheckCircle className="w-20 h-20 text-green-400" />
            </motion.div>
            <h2 className="text-3xl font-black text-green-400">{t("deposit.successTitle")}</h2>
            <p className="text-muted-foreground max-w-sm">{t("deposit.successDesc")}</p>
            <div className="flex flex-col sm:flex-row gap-4 mt-4">
              <a href="/">
                <Button variant="outline" size="lg">{t("deposit.backHome")}</Button>
              </a>
              <Button size="lg" className="bg-green-600 hover:bg-green-700 text-white" onClick={() => { setStep("method"); setMethod(null); setAmount(""); setReceipt(null); }}>
                {t("deposit.newRequest")}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
