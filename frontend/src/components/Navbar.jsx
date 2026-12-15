import { Link, useNavigate } from 'react-router-dom';
import { HeartPulse, LogOut, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from './AuthContext';
export default function Navbar() {
  const { user, logout } = useAuth(); const [open, setOpen] = useState(false); const navigate = useNavigate();
  const signOut = () => { logout(); navigate('/'); };
  return <header className="navbar"><Link to="/" className="brand"><span className="brand-icon"><HeartPulse size={20}/></span>carewell<span className="brand-dot">.</span></Link><button className="menu-toggle" onClick={() => setOpen(!open)} aria-label="Toggle menu">{open ? <X/> : <Menu/>}</button><nav className={open ? 'nav-links open' : 'nav-links'}><a href="/#care">Our care</a><a href="/#about">About us</a>{user ? <><Link to="/dashboard">My dashboard</Link><button className="nav-signin" onClick={signOut}><LogOut size={15}/> Sign out</button></> : <><Link to="/roles" className="nav-signin">Sign in <span>↗</span></Link><Link to="/roles" className="button button-small">Get started <span>→</span></Link></>}</nav></header>;
}
