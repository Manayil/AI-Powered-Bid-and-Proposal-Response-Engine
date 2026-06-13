import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Mail, Lock, Eye, EyeOff, ArrowRight, FileText } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import Button from '../components/ui/Button';
import { signInWithGoogle, signInWithEmail, validateSupabaseConnection } from '../lib/auth';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [configWarning, setConfigWarning] = useState<string | null>(null);
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    validateSupabaseConnection().then(({ ok, error }) => {
      if (!ok && error) setConfigWarning(error);
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setAuthError(null);
    try {
      const { error, session } = await signInWithEmail(email, password);
      if (error) {
        setAuthError(error);
        return;
      }
      if (session) {
        navigate('/dashboard');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setOauthLoading(true);
    try {
      const { error } = await signInWithGoogle();
      if (error) setAuthError(error);
    } catch {
      setAuthError('Unexpected error during Google sign-in.');
    } finally {
      setOauthLoading(false);
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0 },
  };

  return (
    <div className="min-h-screen gradient-bg mesh-gradient flex items-center justify-center p-4">
      <motion.button
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        onClick={toggleTheme}
        className="fixed top-6 right-6 w-12 h-12 rounded-full glass flex items-center justify-center hover:scale-110 transition-transform"
      >
        {theme === 'dark' ? (
          <svg className="w-5 h-5 text-warning" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
          </svg>
        ) : (
          <svg className="w-5 h-5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
          </svg>
        )}
      </motion.button>

      <motion.div
        initial="hidden"
        animate="visible"
        variants={{ visible: { transition: { staggerChildren: 0.1 } } }}
        className="w-full max-w-md"
      >
        <motion.div variants={itemVariants} className="glass-card rounded-2xl p-8 shadow-glow">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl gradient-primary mb-4 shadow-glow">
              <FileText className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-gradient mb-2">ProposalAI</h1>
            <p className="text-muted-foreground">AI-Powered Bid & Proposal Response Engine</p>
          </div>

          {configWarning && (
            <div className="mb-4 p-3 rounded-lg bg-warning/10 border border-warning/20 text-xs text-warning">
              Supabase config: {configWarning}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <motion.div variants={itemVariants} className="space-y-2">
              <label htmlFor="email" className="text-sm font-medium text-foreground">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  autoComplete="email"
                  className="w-full pl-12 pr-4 py-3 rounded-xl glass bg-transparent border border-border/50 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                  required
                />
              </div>
            </motion.div>

            <motion.div variants={itemVariants} className="space-y-2">
              <label htmlFor="password" className="text-sm font-medium text-foreground">Password</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  className="w-full pl-12 pr-12 py-3 rounded-xl glass bg-transparent border border-border/50 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </motion.div>

            <motion.div variants={itemVariants} className="space-y-3">
              <Button
                type="button"
                variant="ghost"
                className="w-full py-3.5 flex items-center justify-center gap-3"
                loading={oauthLoading}
                disabled={oauthLoading || loading}
                onClick={handleGoogleSignIn}
              >
                <svg className="w-5 h-5" viewBox="0 0 533.5 544.3" xmlns="http://www.w3.org/2000/svg">
                  <path d="M533.5 278.4c0-17.4-1.6-34.1-4.6-50.4H272v95.4h146.9c-6.3 34-25.9 62.8-55.2 82v68.1h89.2c52.2-48.1 82.6-119 82.6-195.1z" fill="#4285F4"/>
                  <path d="M272 544.3c73.6 0 135.5-24.3 180.6-66.1l-89.2-68.1c-24.8 16.7-56.7 26.6-91.4 26.6-70.3 0-129.9-47.4-151.3-111.3H30.1v69.9C75.8 487.2 168.6 544.3 272 544.3z" fill="#34A853"/>
                  <path d="M120.7 323.4c-10.8-32.3-10.8-67 0-99.3V154.2H30.1c-39.6 77.3-39.6 169.9 0 247.2l90.6-78.0z" fill="#FBBC05"/>
                  <path d="M272 107.7c39.9 0 75.9 13.7 104.2 40.5l78.2-78.2C403.7 24.1 345.8 0 272 0 168.6 0 75.8 57.1 30.1 154.2l90.6 69.9C142.1 155.1 201.7 107.7 272 107.7z" fill="#EA4335"/>
                </svg>
                Continue with Google
              </Button>

              {authError && (
                <div className="text-sm text-red-500 text-center p-2 rounded-lg bg-error/10">{authError}</div>
              )}

              <Button type="submit" className="w-full py-3.5" loading={loading} disabled={loading || oauthLoading}>
                Sign In
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </motion.div>
          </form>

          <motion.div variants={itemVariants} className="mt-6 text-center">
            <p className="text-sm text-muted-foreground">
              Don&apos;t have an account?{' '}
              <Link to="/signup" className="text-primary hover:text-primary/80 font-medium">
                Sign Up
              </Link>
            </p>
          </motion.div>
        </motion.div>
      </motion.div>
    </div>
  );
}
