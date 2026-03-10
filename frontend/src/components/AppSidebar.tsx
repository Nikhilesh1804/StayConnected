import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useFriendRequests } from '../context/FriendRequestsContext';

const IconUsers = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" width={17} height={17}>
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
    <circle cx="9" cy="7" r="4"/>
    <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
    <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
  </svg>
);

const IconBell = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" width={17} height={17}>
    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
    <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
  </svg>
);

const IconMessages = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" width={17} height={17}>
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
  </svg>
);

const IconLogout = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" width={15} height={15}>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
    <polyline points="16 17 21 12 16 7"/>
    <line x1="21" y1="12" x2="9" y2="12"/>
  </svg>
);

export default function AppSidebar() {
  const { user, logout } = useAuth();
  const { pendingCount } = useFriendRequests();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItem = (to: string, label: string, icon: React.ReactNode, badge?: number) => (
    <NavLink
      to={to}
      className={({ isActive }) => `sidebar-item${isActive ? ' active' : ''}`}
    >
      <span className="sidebar-item-icon">{icon}</span>
      {label}
      {badge != null && badge > 0 && (
        <span className="sidebar-badge">{badge}</span>
      )}
    </NavLink>
  );

  return (
    <aside className="sidebar">
      {/* Brand */}
      <div className="sidebar-header">
        <div className="sidebar-brand">
          <span className="sidebar-brand-dot" />
          StayConnected
        </div>
      </div>

      {/* Nav */}
      <div className="sidebar-body">
        <div className="sidebar-section-label">Workspace</div>
        {navItem('/users', 'Discover People', <IconUsers />)}
        {navItem('/requests', 'Friend Requests', <IconBell />, pendingCount)}

        <div className="sidebar-divider" />

        <div className="sidebar-section-label">Messages</div>
        {navItem('/conversations', 'Direct Messages', <IconMessages />)}
      </div>

      {/* User + Logout */}
      <div className="sidebar-footer">
        <div className="sidebar-user">
          <div className="avatar-placeholder avatar-sm avatar-circle">
            {user?.displayName.charAt(0).toUpperCase()}
          </div>
          <div className="sidebar-user-info">
            <div className="sidebar-username">{user?.displayName}</div>
            <div className="sidebar-status">Active</div>
          </div>
          <button className="sidebar-logout" onClick={handleLogout} title="Sign out">
            <IconLogout />
          </button>
        </div>
      </div>
    </aside>
  );
}
