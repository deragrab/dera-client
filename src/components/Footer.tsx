import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { useTaxonomy } from "../lib/taxonomy";

// Shop links follow the sections set up in Admin → Products (Tops, Bottoms, and any added later).
const cols = (shop: [string, string][]) => [
  {
    title: "Shop",
    links: [["New in", "/shop"], ...shop, ["Drops", "/drops"]],
  },
  {
    title: "Help",
    links: [
      ["Track an order", "/track"],
      ["Your bag", "/cart"],
      ["Your account", "/account"],
      ["Order on WhatsApp", "/shop"],
    ],
  },
  {
    title: "Dera",
    links: [
      ["Community", "/community"],
      ["Our story", "/"],
      ["Careers", "/"],
    ],
  },
];

export function Footer() {
  const taxonomy = useTaxonomy();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const sub = useMutation({ mutationFn: () => api.subscribe(email) });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!/\S+@\S+\.\S+/.test(email))
      return setError("Enter an email like name@example.com.");
    setError("");
    sub.mutate();
  };
  return (
    <footer className="bg-espresso-deep pb-28 text-cream md:pb-10">
      <div className="mx-auto max-w-[1400px] px-5 pt-20 md:px-8">
        <div className="grid gap-14 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <h2 className="font-condensed max-w-[16ch] text-[clamp(36px,4vw,56px)] font-extrabold leading-[0.95] tracking-[-0.02em]">
              See new designs before anyone else.
            </h2>
            <p className="mt-4 max-w-[44ch] text-cream/70">
              One email when a collection is coming, one when it opens. No daily
              sales mail.
            </p>
            {sub.isSuccess ? (
              <p className="mt-6 text-[17px]">
                Subscribed. Your first email arrives before the next drop.
              </p>
            ) : (
              <form
                onSubmit={submit}
                className="mt-6 flex max-w-[480px] flex-col gap-3 sm:flex-row"
                noValidate
              >
                <label htmlFor="news" className="sr-only">
                  Email address
                </label>
                <input
                  id="news"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  inputMode="email"
                  className="flex-1 rounded-full border border-cream/20 bg-transparent px-5 py-3.5 text-[16px] placeholder:text-cream/40 focus:border-cream/60 focus:outline-none"
                />
                <button
                  disabled={sub.isPending}
                  className="rounded-full bg-cream px-6 py-3.5 text-[16px] font-semibold text-ink disabled:opacity-60"
                >
                  {sub.isPending ? "Subscribing…" : "Subscribe"}
                </button>
              </form>
            )}
            {(error || sub.isError) && (
              <p className="mt-2 text-[14px] text-sand">
                {error || "We could not subscribe you. Try again."}
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
            {cols(
              taxonomy.sections.map(
                (s) => [s.label, `/shop/${s.slug}`] as [string, string],
              ),
            ).map((c) => (
              <div key={c.title}>
                <p className="font-semibold">{c.title}</p>
                <ul className="mt-4 space-y-2.5 text-[15px] text-cream/65">
                  {c.links.map(([label, to]) => (
                    <li key={label}>
                      <Link
                        to={to}
                        className="transition-colors hover:text-cream"
                      >
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <p
          className="font-condensed mt-20 select-none text-[23vw] font-extrabold leading-[0.78] tracking-[-0.04em] text-cream/[0.06] md:text-[20vw]"
          aria-hidden="true"
        >
          DERA
        </p>
        <div className="flex flex-col justify-between gap-3 border-t border-cream/10 pt-6 text-[13px] text-cream/50 md:flex-row">
          <p>
            Secure payments by Paystack: card, bank transfer, USSD and Apple
            Pay.
          </p>
          <p>
            © {new Date().getFullYear()} Dera Clothing, Lagos.{" "}
            {/* <Link to="/admin" className="underline-offset-4 hover:underline">
              Staff
            </Link> */}
          </p>
        </div>
      </div>
    </footer>
  );
}
