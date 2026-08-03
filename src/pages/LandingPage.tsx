import { Link } from 'react-router-dom';
import {
  Shield,
  Building2,
  MessageSquare,
  FileText,
  Clock,
  Lock,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Bot,
  Bell,
  CreditCard,
} from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/lib/auth';

export function LandingPage() {
  const { user, profile } = useAuth();

  const dashboardLink = user
    ? profile?.role === 'super_admin'
      ? '/admin'
      : profile?.role === 'mutualist' || profile?.role === 'reader'
        ? '/m'
        : '/app'
    : '/login';

  return (
    <div className="min-h-screen bg-white">
      {/* Nav */}
      <header className="sticky top-0 z-40 glass border-b border-ink-200/60">
        <div className="max-w-7xl mx-auto h-16 flex items-center justify-between px-4 lg:px-8">
          <Logo />
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-ink-600">
            <a href="#features" className="hover:text-ink-900 transition">Fonctionnalités</a>
            <a href="#how" className="hover:text-ink-900 transition">Comment ça marche</a>
            <a href="#pricing" className="hover:text-ink-900 transition">Tarifs</a>
          </nav>
          <div className="flex items-center gap-3">
            {user ? (
              <Link to={dashboardLink}>
                <Button size="sm" rightIcon={<ArrowRight size={16} />}>Accéder à mon espace</Button>
              </Link>
            ) : (
              <>
                <Link to="/login" className="hidden sm:block">
                  <Button variant="ghost" size="sm">Se connecter</Button>
                </Link>
                <Link to="/register">
                  <Button size="sm" rightIcon={<ArrowRight size={16} />}>Démarrer l'essai</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10">
          <div className="absolute top-0 right-0 h-96 w-96 bg-brand-100/40 rounded-full blur-3xl -translate-y-1/4 translate-x-1/4" />
          <div className="absolute bottom-0 left-0 h-96 w-96 bg-accent-100/30 rounded-full blur-3xl translate-y-1/4 -translate-x-1/4" />
        </div>
        <div className="max-w-7xl mx-auto px-4 lg:px-8 pt-16 lg:pt-24 pb-20 lg:pb-32">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div className="animate-fade-in">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-brand-50 text-brand-700 text-xs font-semibold mb-5">
                <Sparkles size={14} />
                Plateforme SaaS multi-mutuelle
              </div>
              <h1 className="font-display font-extrabold text-4xl lg:text-5xl text-ink-900 leading-[1.1] tracking-tight">
                La connaissance de votre mutuelle,
                <span className="text-brand-600"> accessible en langage naturel.</span>
              </h1>
              <p className="mt-5 text-lg text-ink-600 leading-relaxed max-w-xl">
                Espro centralise vos documents et permet à vos mutualistes d'obtenir
                des réponses instantanées grâce à une IA fondée exclusivement sur vos
                sources. Chaque mutuelle dispose de son espace isolé et sécurisé.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/register">
                  <Button size="lg" leftIcon={<Sparkles size={18} />}>Démarrer l'essai gratuit</Button>
                </Link>
                <Link to="/login">
                  <Button size="lg" variant="outline">Se connecter</Button>
                </Link>
              </div>
              <div className="mt-6 flex items-center gap-5 text-sm text-ink-500">
                <span className="inline-flex items-center gap-1.5"><CheckCircle2 size={16} className="text-brand-600" /> 7 jours d'essai</span>
                <span className="inline-flex items-center gap-1.5"><CheckCircle2 size={16} className="text-brand-600" /> Sans carte bancaire</span>
              </div>
            </div>

            {/* Hero card mockup */}
            <div className="relative animate-fade-in" style={{ animationDelay: '0.1s' }}>
              <div className="bg-white rounded-2xl shadow-card-lg border border-ink-200/70 p-5">
                <div className="flex items-center gap-3 pb-4 border-b border-ink-100">
                  <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center">
                    <Building2 size={20} className="text-white" />
                  </div>
                  <div>
                    <p className="font-semibold text-ink-900 text-sm">Mutuelle Espro</p>
                    <p className="text-xs text-ink-400">Espace mutualiste</p>
                  </div>
                </div>
                <div className="py-4 space-y-3">
                  <div className="bg-ink-50 rounded-xl p-3 text-sm text-ink-700">
                    Quels sont les délais de remboursement pour les soins dentaires ?
                  </div>
                  <div className="flex gap-2">
                    <div className="h-7 w-7 rounded-full bg-brand-100 flex items-center justify-center shrink-0">
                      <Bot size={16} className="text-brand-700" />
                    </div>
                    <div className="bg-brand-50 rounded-xl p-3 text-sm text-ink-800 flex-1">
                      Selon le règlement intérieur (art. 12), les soins dentaires sont remboursés
                      sous <strong>15 jours</strong> après réception d'un dossier complet.
                      <div className="mt-2 flex items-center gap-1.5 text-xs text-brand-700">
                        <FileText size={12} /> Règlement intérieur — Article 12
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="absolute -bottom-5 -left-5 bg-white rounded-xl shadow-card-lg border border-ink-200 p-3 flex items-center gap-3 animate-fade-in" style={{ animationDelay: '0.3s' }}>
                <div className="h-9 w-9 rounded-lg bg-accent-100 flex items-center justify-center">
                  <Clock size={18} className="text-accent-600" />
                </div>
                <div>
                  <p className="text-xs text-ink-400">Période de grâce</p>
                  <p className="text-sm font-semibold text-ink-900">5 jours après expiration</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-20 lg:py-28 bg-ink-50">
        <div className="max-w-7xl mx-auto px-4 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <p className="text-sm font-semibold text-brand-600 uppercase tracking-wider">Fonctionnalités</p>
            <h2 className="mt-2 font-display font-extrabold text-3xl lg:text-4xl text-ink-900">
              Tout ce qu'il faut pour servir vos mutualistes
            </h2>
            <p className="mt-4 text-ink-600">
              De la gestion documentaire à l'IA conversationnelle, en passant par les
              abonnements et la sécurité multi-tenant.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              { icon: Building2, title: 'Multi-mutuelle isolée', text: 'Chaque mutuelle a son espace, ses documents et son lien personnalisé. Aucune fuite entre tenants.' },
              { icon: FileText, title: 'Gestion documentaire', text: 'Upload PDF, Word, Excel, images. Catégories, tags, versions et statuts brouillon/publié/archivé.' },
              { icon: Bot, title: 'IA fondée sur vos sources', text: 'L’IA répond uniquement à partir des documents de la mutuelle et cite ses sources. Jamais d’invention.' },
              { icon: MessageSquare, title: 'Lien personnalisé', text: 'Un lien unique et non devinable redirige vos mutualistes vers leur espace dédié.' },
              { icon: CreditCard, title: 'Abonnements mensuel/annuel', text: 'Facturation récurrente, essai de 7 jours, période de grâce de 5 jours et suspension automatique.' },
              { icon: Bell, title: 'Notifications & relances', text: 'Alertes J-7, J-3, J-1, en période de grâce et lors du blocage ou de la réactivation.' },
              { icon: Lock, title: 'Sécurité & audit', text: 'RLS, chiffrement, journal d’audit des connexions, uploads et suppressions.' },
              { icon: Clock, title: 'Période d’essai 7 jours', text: 'Chaque mutuelle démarre avec un essai gratuit de 7 jours, sans carte bancaire.' },
              { icon: Shield, title: 'Conformité & traçabilité', text: 'Les documents supprimés restent tracés dans le journal d’audit. Rétention configurable.' },
            ].map((f) => (
              <div key={f.title} className="bg-white rounded-2xl border border-ink-200/70 p-6 card-shadow hover:shadow-card-lg hover:border-ink-300 transition-all duration-300">
                <div className="h-11 w-11 rounded-xl bg-brand-50 flex items-center justify-center mb-4">
                  <f.icon size={20} className="text-brand-600" />
                </div>
                <h3 className="font-display font-semibold text-ink-900">{f.title}</h3>
                <p className="mt-2 text-sm text-ink-600 leading-relaxed">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="py-20 lg:py-28">
        <div className="max-w-7xl mx-auto px-4 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <p className="text-sm font-semibold text-brand-600 uppercase tracking-wider">Comment ça marche</p>
            <h2 className="mt-2 font-display font-extrabold text-3xl lg:text-4xl text-ink-900">
              Trois étapes pour votre mutuelle
            </h2>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            {[
              { step: '01', title: 'Créez votre espace', text: 'Inscrivez-vous, configurez le nom, le logo et le lien personnalisé de votre mutuelle. L’essai de 7 jours démarre immédiatement.' },
              { step: '02', title: 'Déposez vos documents', text: 'Uploadez vos PDF, Word, Excel. Organisez-les par catégories. L’IA indexe automatiquement le contenu.' },
              { step: '03', title: 'Vos membres interrogent l’IA', text: 'Partagez le lien personnalisé. Vos mutualistes posent leurs questions et obtiennent des réponses sourcées.' },
            ].map((s) => (
              <div key={s.step} className="relative">
                <div className="text-5xl font-display font-extrabold text-brand-100">{s.step}</div>
                <h3 className="mt-2 font-display font-semibold text-xl text-ink-900">{s.title}</h3>
                <p className="mt-2 text-sm text-ink-600 leading-relaxed">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-20 lg:py-28 bg-ink-50">
        <div className="max-w-5xl mx-auto px-4 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <p className="text-sm font-semibold text-brand-600 uppercase tracking-wider">Tarifs</p>
            <h2 className="mt-2 font-display font-extrabold text-3xl lg:text-4xl text-ink-900">
              Un abonnement simple et transparent
            </h2>
            <p className="mt-4 text-ink-600">7 jours d'essai gratuit, puis choisissez votre rythme.</p>
          </div>
          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-ink-200/70 p-8 card-shadow">
              <p className="text-sm font-semibold text-ink-500">Mensuel</p>
              <p className="mt-3 font-display font-extrabold text-4xl text-ink-900">25 000 <span className="text-lg font-semibold text-ink-500">FCFA/mois</span></p>
              <ul className="mt-6 space-y-3 text-sm text-ink-700">
                <li className="flex gap-2"><CheckCircle2 size={18} className="text-brand-600 shrink-0" /> Essai 7 jours inclus</li>
                <li className="flex gap-2"><CheckCircle2 size={18} className="text-brand-600 shrink-0" /> Période de grâce 5 jours</li>
                <li className="flex gap-2"><CheckCircle2 size={18} className="text-brand-600 shrink-0" /> Renouvellement automatique</li>
                <li className="flex gap-2"><CheckCircle2 size={18} className="text-brand-600 shrink-0" /> Tous les modules inclus</li>
              </ul>
              <Link to="/register" className="block mt-8"><Button className="w-full" variant="outline">Choisir le mensuel</Button></Link>
            </div>
            <div className="bg-white rounded-2xl border-2 border-brand-500 p-8 card-shadow-lg relative">
              <div className="absolute -top-3 right-6 px-3 py-1 rounded-full bg-brand-600 text-white text-xs font-semibold">2 mois offerts</div>
              <p className="text-sm font-semibold text-brand-600">Annuel</p>
              <p className="mt-3 font-display font-extrabold text-4xl text-ink-900">250 000 <span className="text-lg font-semibold text-ink-500">FCFA/an</span></p>
              <ul className="mt-6 space-y-3 text-sm text-ink-700">
                <li className="flex gap-2"><CheckCircle2 size={18} className="text-brand-600 shrink-0" /> Essai 7 jours inclus</li>
                <li className="flex gap-2"><CheckCircle2 size={18} className="text-brand-600 shrink-0" /> Économisez 50 000 FCFA</li>
                <li className="flex gap-2"><CheckCircle2 size={18} className="text-brand-600 shrink-0" /> Renouvellement automatique</li>
                <li className="flex gap-2"><CheckCircle2 size={18} className="text-brand-600 shrink-0" /> Tous les modules inclus</li>
              </ul>
              <Link to="/register" className="block mt-8"><Button className="w-full">Choisir l'annuel</Button></Link>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 lg:py-28">
        <div className="max-w-4xl mx-auto px-4 lg:px-8">
          <div className="relative overflow-hidden bg-gradient-to-br from-brand-700 to-brand-900 rounded-3xl p-10 lg:p-16 text-center">
            <div className="absolute inset-0 opacity-10">
              <div className="absolute top-0 right-0 h-64 w-64 bg-white rounded-full blur-3xl" />
            </div>
            <h2 className="relative font-display font-extrabold text-3xl lg:text-4xl text-white">Prêt à moderniser votre mutuelle ?</h2>
            <p className="relative mt-4 text-brand-100 max-w-xl mx-auto">Démarrez votre essai gratuit de 7 jours dès maintenant. Aucune carte requise.</p>
            <Link to="/register" className="relative inline-block mt-8">
              <Button size="lg" className="bg-white text-brand-700 hover:bg-brand-50">Créer mon espace mutuelle</Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-ink-200 py-10">
        <div className="max-w-7xl mx-auto px-4 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <Logo size="sm" />
          <p className="text-sm text-ink-400">© {new Date().getFullYear()} Espro. Plateforme SaaS multi-mutuelle.</p>
        </div>
      </footer>
    </div>
  );
}
