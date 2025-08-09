import React, { useState, useCallback } from 'react';
import { User } from './types';
import RegisterView from './components/RegisterView';
import RecognizeView from './components/RecognizeView';
import { FaceIdIcon, UserPlusIcon } from './components/icons';

type View = 'register' | 'recognize';

const App: React.FC = () => {
  const [view, setView] = useState<View>('register');
  const [users, setUsers] = useState<User[]>([]);

  const handleAddUser = useCallback((newUser: User) => {
    setUsers(prevUsers => [...prevUsers, newUser]);
  }, []);

  const renderView = () => {
    switch (view) {
      case 'register':
        return <RegisterView onRegister={handleAddUser} />;
      case 'recognize':
        return <RecognizeView registeredUsers={users} />;
      default:
        return <RegisterView onRegister={handleAddUser} />;
    }
  };

  const NavButton = ({ active, onClick, children }: { active: boolean, onClick: () => void, children: React.ReactNode }) => (
    <button
      onClick={onClick}
      className={`flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold transition-all duration-150 ease-in-out transform focus:outline-none ${
        active
          ? 'bg-sky-500 text-white border-b-2 border-sky-700 translate-y-1'
          : 'bg-slate-700 text-slate-200 border-b-4 border-slate-900 hover:bg-slate-600 hover:border-slate-800 hover:-translate-y-0.5'
      }`}
    >
      {children}
    </button>
  );

  return (
    <div className="min-h-screen flex flex-col items-center p-4 sm:p-6 lg:p-8">
      <div className="w-full max-w-4xl mx-auto">
        <header className="text-center mb-8">
          <h1 className="text-4xl font-bold text-sky-300 tracking-tight">Employee Face ID</h1>
          <p className="text-slate-400 mt-2">Register your profile and get recognized using the power of AI.</p>
        </header>
        
        <main className="bg-slate-900/60 backdrop-blur-md rounded-xl shadow-2xl border border-sky-900/50 p-4 sm:p-8">
          <nav className="flex justify-center items-center mb-8">
            <div className="flex space-x-4 bg-slate-800/50 p-2 rounded-xl">
              <NavButton active={view === 'register'} onClick={() => setView('register')}>
                <UserPlusIcon className="h-5 w-5" />
                Register
              </NavButton>
              <NavButton active={view === 'recognize'} onClick={() => setView('recognize')}>
                <FaceIdIcon className="h-5 w-5" />
                Recognize
              </NavButton>
            </div>
          </nav>
          {renderView()}
        </main>

        <footer className="text-center mt-8 text-sm text-slate-400">
            <p>Built with React, Tailwind | Designed by Dipak Dabgar</p>
            <p>There are {users.length} user(s) registered.</p>
        </footer>
      </div>
    </div>
  );
};

export default App;