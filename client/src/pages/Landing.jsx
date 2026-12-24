import { Link } from 'react-router-dom';
import { Icons, Button } from '../ui.jsx';

const FEATURES = [
  {
    icon: Icons.link,
    title: 'Public request link',
    text: 'Share one link. Prospective clients send you structured requests without creating an account — accept to create the client and project instantly.',
  },
  {
    icon: Icons.projects,
    title: 'Clients & projects',
    text: 'Every client, project and deadline in one place — with status tracking from pending to completed.',
  },
  {
    icon: Icons.invoices,
    title: 'Invoices in one click',
    text: 'Generate a professional PDF invoice and email it to your client with your bank or wallet details attached.',
  },
  {
    icon: Icons.transactions,
    title: 'Client-linked finances',
    text: 'Every income and expense is tied to a client and project — see exactly which clients and platforms actually pay you.',
  },
  {
    icon: Icons.dashboard,
    title: 'Dashboard & analytics',
    text: 'Income vs expense, platform-wise earnings and pending payments — charts that answer the question before you ask it.',
  },
  {
    icon: Icons.insights,
    title: 'AI insights & chatbot',
    text: 'Ask “How much did I earn from Ahsan?” in plain language and get answers from your own records, plus a monthly AI report.',
  },
];

const STEPS = [
  { n: '1', title: 'Share your link', text: 'Put your personal request link in your bio, profile or chat.' },
  { n: '2', title: 'Do the work', text: 'Accept requests, track projects and mark them completed.' },
  { n: '3', title: 'Invoice & get paid', text: 'Send the invoice by email, get paid outside the app, mark it paid.' },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-white text-slate-800">
      {/* Header */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
            FF
          </span>
          <span className="text-lg font-bold tracking-tight text-slate-900">FreelanceFin</span>
        </div>
        <nav className="flex items-center gap-2 sm:gap-3">
          <Link to="/login" className="px-3 py-2 text-sm font-semibold text-slate-600 hover:text-slate-900">
            Log in
          </Link>
          <Link to="/signup">
            <Button>Get started free</Button>
          </Link>
        </nav>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-10 text-center sm:px-6 sm:pt-16">
        <span className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          <Icons.sparkles className="h-3.5 w-3.5" /> Built for Fiverr, Upwork & direct clients
        </span>
        <h2 className="mx-auto mt-5 max-w-3xl text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
          Your clients, projects and finances — <span className="text-indigo-600">in one place</span>
        </h2>
        <p className="mx-auto mt-5 max-w-2xl text-base text-slate-600 sm:text-lg">
          FreelanceFin connects client intake, project tracking, invoicing and financial analysis in
          one simple workflow. Stop chasing spreadsheets — know who owes you what, which platform
          pays best, and what you actually earned this month.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link to="/signup">
            <Button className="px-6 py-3 text-base">Create your free account</Button>
          </Link>
          <Link to="/login">
            <Button variant="secondary" className="px-6 py-3 text-base">
              Try the live demo
            </Button>
          </Link>
        </div>
        <p className="mt-4 text-xs text-slate-400">
          Demo login: demo@freelancefin.app / demo12345
        </p>
      </section>

      {/* Features */}
      <section className="border-t border-slate-100 bg-slate-50 py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h3 className="text-center text-2xl font-bold text-slate-900">
            Everything a one-person business needs
          </h3>
          <p className="mx-auto mt-2 max-w-xl text-center text-sm text-slate-500">
            General accounting tools are built for businesses with accountants. FreelanceFin is built
            around how freelancers actually work.
          </p>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div
                key={title}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md"
              >
                <span className="inline-flex rounded-lg bg-indigo-50 p-2 text-indigo-600">
                  <Icon />
                </span>
                <h4 className="mt-3 text-sm font-bold text-slate-900">{title}</h4>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h3 className="text-center text-2xl font-bold text-slate-900">How it works</h3>
        <div className="mt-10 grid gap-8 sm:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.n} className="text-center">
              <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-indigo-600 text-lg font-bold text-white">
                {s.n}
              </span>
              <h4 className="mt-4 text-sm font-bold text-slate-900">{s.title}</h4>
              <p className="mt-1.5 text-sm text-slate-600">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="bg-slate-900 py-14">
        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
          <h3 className="text-2xl font-bold text-white">Ready to see where your money comes from?</h3>
          <p className="mt-2 text-sm text-slate-300">
            Set up takes less than two minutes. Your data is private to your account.
          </p>
          <Link to="/signup" className="mt-6 inline-block">
            <Button className="px-6 py-3">Get started — it&apos;s free</Button>
          </Link>
        </div>
      </section>

      <footer className="border-t border-slate-100 py-8 text-center text-xs text-slate-400">
        FreelanceFin · Final Year Project · FCIT, University of the Punjab, Jhelum campus
      </footer>
    </div>
  );
}
