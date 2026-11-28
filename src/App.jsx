import { useEffect, useState } from 'react';
import ConstellationCanvas from './components/ConstellationCanvas';
import LandingPage from './components/LandingPage';
import AuthModal from './components/AuthModal';
import Dashboard from './components/Dashboard';
import { supabase } from './lib/supabase';

export default function App() {
  const [view, setView] = useState('landing'); // 'landing' | 'auth' | 'dashboard'
  const [session, setSession] = useState(null);
  const [isDemo, setIsDemo] = useState(false);

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      if (data?.session) {
        setSession(data.session);
        setIsDemo(false);
        setView('dashboard');
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      if (nextSession) {
        setSession(nextSession);
        setIsDemo(false);
        setView('dashboard');
      }
    });

    return () => {
      mounted = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  const handleEnterDemo = () => {
    setIsDemo(true);
    setSession(null);
    setView('dashboard');
  };

  const handleLogout = async () => {
    if (!isDemo) {
      await supabase.auth.signOut();
    }
    setIsDemo(false);
    setSession(null);
    setView('landing');
  };

  return (
    <div className="relative min-h-screen bg-[#040711] text-slate-100">
      <ConstellationCanvas />

      {view === 'landing' && (
        <LandingPage onOpenAuth={() => setView('auth')} onEnterDemo={handleEnterDemo} />
      )}

      {view === 'auth' && (
        <AuthModal
          onBack={() => setView('landing')}
          onAuthenticated={(sess) => {
            setSession(sess);
            setIsDemo(false);
            setView('dashboard');
          }}
          onEnterDemo={handleEnterDemo}
        />
      )}

      {view === 'dashboard' && (
        <Dashboard
          session={session}
          isDemo={isDemo}
          onLogout={handleLogout}
          onSwitchToAuth={() => {
            setIsDemo(false);
            setView('auth');
          }}
        />
      )}
    </div>
  );
}
