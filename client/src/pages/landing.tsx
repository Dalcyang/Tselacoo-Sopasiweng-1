import { Link } from "wouter";
import { Button } from "@/components/ui/button";

export default function Landing() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-primary/5 to-background text-foreground">
      {/* Header */}
      <header className="container mx-auto px-4 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 bg-primary rounded-full flex items-center justify-center">
            <span className="text-white text-sm font-bold">T</span>
          </div>
          <span className="font-extrabold text-xl text-primary">Tselacoo</span>
        </div>
        <nav className="flex items-center gap-3">
          <Link href="/login"><a className="text-sm hover:underline">Login</a></Link>
          <Link href="/register"><a className="text-sm hover:underline">Register</a></Link>
        </nav>
      </header>

      {/* Hero */}
      <section className="container mx-auto px-4 py-10 md:py-16 grid md:grid-cols-2 gap-8 items-center">
        <div>
          <h1 className="text-3xl md:text-5xl font-extrabold leading-tight">
            Safe, Reliable and Local Rides across South Africa
          </h1>
          <p className="mt-4 text-muted-foreground text-base md:text-lg">
            Join Tselacoo today. Request rides in minutes, track live on Mapbox-powered maps, and pay seamlessly.
          </p>
          <div className="mt-6 flex gap-3">
            <Link href="/register">
              <Button size="lg" className="bg-primary text-primary-foreground">Get Started</Button>
            </Link>
            <Link href="/login">
              <Button size="lg" variant="outline">I already have an account</Button>
            </Link>
          </div>
          <div className="mt-4 text-xs text-muted-foreground">
            Drivers can apply after signing in. Admin access is restricted.
          </div>
        </div>
        <div className="relative">
          <div className="aspect-[4/3] w-full rounded-xl overflow-hidden border bg-muted flex items-center justify-center">
            <div className="text-center p-6">
              <div className="w-16 h-16 bg-primary rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-white text-2xl">🚗</span>
              </div>
              <p className="font-medium">Live tracking with Mapbox</p>
              <p className="text-sm text-muted-foreground mt-1">Beautiful, responsive UI optimized for mobile</p>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="container mx-auto px-4 pb-16 grid md:grid-cols-3 gap-4">
        <div className="p-4 rounded-lg border bg-background">
          <div className="font-semibold">Secure Onboarding</div>
          <p className="text-sm text-muted-foreground mt-1">SA ID, Smart Card upload, and Proof of Address verification for safety.</p>
        </div>
        <div className="p-4 rounded-lg border bg-background">
          <div className="font-semibold">Request & Match</div>
          <p className="text-sm text-muted-foreground mt-1">Request a ride and get matched with nearby drivers fast.</p>
        </div>
        <div className="p-4 rounded-lg border bg-background">
          <div className="font-semibold">Simple Payments</div>
          <p className="text-sm text-muted-foreground mt-1">Cash now; cards and in-app payments coming soon.</p>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-6 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} Tselacoo. All rights reserved.
      </footer>
    </main>
  );
}
