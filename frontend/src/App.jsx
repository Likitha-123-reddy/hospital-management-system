import { Navigate, Route, Routes } from 'react-router-dom';
import Dashboard from './components/Dashboard';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import Login from './pages/Login';
import RoleSelection from './pages/RoleSelection';
import Signup from './pages/Signup';
import { useAuth } from './components/AuthContext';
function DashboardEntry() { const { user } = useAuth(); if (!user) return <Navigate to="/roles" replace/>; return <Dashboard role={user.role}/>; }
export default function App() { return <Routes><Route path="/" element={<Home/>}/><Route path="/roles" element={<RoleSelection/>}/><Route path="/login/:role" element={<Login/>}/><Route path="/signup/:role" element={<Signup/>}/><Route path="/dashboard" element={<ProtectedRoute><DashboardEntry/></ProtectedRoute>}/><Route path="*" element={<Navigate to="/" replace/>}/></Routes>; }
