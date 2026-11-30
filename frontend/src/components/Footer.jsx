import React from 'react';
import { Link } from 'react-router-dom';
import './Footer.css';

const Footer = () => {
  return (
    <footer className="footer-container">
      <div className="footer-content">
        
        {/* Left: Brand & Socials */}
        <div className="footer-brand">
          <div className="footer-logo-container">
            <h3 style={{ margin: 0, fontSize: '1.4rem', color: '#1e293b' }}>Urban Stay Hub</h3>
          </div>
          <p className="footer-desc" style={{ fontStyle: 'italic' }}>
            Your trusted platform for finding verified rooms, flats, and hostels across Nepal. 
            Comfort, connection, and city living made easy.
          </p>
          
          <div className="social-links">
            <a href="#" className="social-icon facebook" title="Facebook">
              <svg width="22" height="22" fill="currentColor" viewBox="0 0 24 24"><path d="M18.77 7.46H14.5v-1.9c0-.9.6-1.1 1-1.1h3V.5h-4.33C10.24.5 9.5 3.44 9.5 5.32v2.15h-3v4h3v12h5v-12h3.85l.42-4z"/></svg>
            </a>
            <a href="#" className="social-icon instagram" title="Instagram">
              <svg width="22" height="22" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2.16c3.2 0 3.58.01 4.85.07 3.25.15 4.77 1.69 4.92 4.92.06 1.27.07 1.65.07 4.85s-.01 3.58-.07 4.85c-.15 3.23-1.66 4.77-4.92 4.92-1.27.06-1.64.07-4.85.07s-3.58-.01-4.85-.07c-3.26-.15-4.77-1.7-4.92-4.92-.06-1.27-.07-1.64-.07-4.85s.01-3.58.07-4.85c.15-3.23 1.66-4.77 4.92-4.92 1.27-.06 1.64-.07 4.85-.07M12 0C8.74 0 8.33.01 7.05.07c-4.27.2-6.78 2.71-6.98 6.98C0 8.33 0 8.74 0 12s.01 3.67.07 4.95c.2 4.27 2.71 6.78 6.98 6.98C8.33 23.99 8.74 24 12 24s3.67-.01 4.95-.07c4.27-.2 6.78-2.71 6.98-6.98C23.99 15.67 24 15.26 24 12s-.01-3.67-.07-4.95c-.2-4.27-2.71-6.78-6.98-6.98C15.67.01 15.26 0 12 0zm0 5.84A6.16 6.16 0 1 0 18.16 12 6.16 6.16 0 0 0 12 5.84zm0 10.16A4 4 0 1 1 16 12a4 4 0 0 1-4 4zm5.23-10.6a1.44 1.44 0 1 1-1.44-1.44 1.44 1.44 0 0 1 1.44 1.44z"/></svg>
            </a>
            <a href="#" className="social-icon whatsapp" title="WhatsApp">
              <svg width="22" height="22" fill="currentColor" viewBox="0 0 24 24"><path d="M12.03 2.5a9.5 9.5 0 0 1 8.23 14.28L21.5 22l-5.38-1.4a9.5 9.5 0 1 1-4.09-18.1m0 1.6A7.9 7.9 0 0 0 5.2 16.3l-1.35 4.45 4.63-1.21a7.9 7.9 0 1 0 3.55-15.44m4.55 10.74c-.25-.12-1.47-.72-1.7-.8-.23-.08-.4-.12-.56.12-.17.25-.64.8-.78.97-.15.16-.29.18-.54.06-1.2-.56-2.28-1.25-3.1-2.14-.65-.7-.96-1.12-1.1-1.37-.14-.24-.01-.37.11-.5l.4-.46c.12-.15.17-.25.25-.41.08-.17.04-.32-.02-.45-.06-.12-.56-1.35-.77-1.85-.2-.48-.4-.42-.56-.42h-.47c-.17 0-.45.06-.68.32-.23.25-.87.85-.87 2.08 0 1.23.9 2.42 1.02 2.58.12.16 1.76 2.69 4.26 3.77 1.07.46 1.64.67 2.25.83.6.15 1.15.13 1.58.08.48-.06 1.47-.6 1.68-1.18.2-.58.2-1.08.14-1.18-.06-.1-.23-.16-.48-.28z"/></svg>
            </a>
          </div>
        </div>

        {/* Middle: Quick Links */}
        <div className="footer-links">
          <h4>Quick Links</h4>
          <ul>
            <li><Link to="/">Home</Link></li>
            <li><Link to="/properties">Browse Properties</Link></li>
            <li><Link to="/register">Add Property</Link></li>
            <li><Link to="/login">Owner Login</Link></li>
            <li><Link to="/forgot-password">Reset Password</Link></li>
          </ul>
        </div>

        {/* Right: Contact Us */}
        <div className="footer-support">
          <h4>Contact Us</h4>
          <ul className="contact-list" style={{ listStyle: 'none', padding: 0, margin: '0 0 20px 0', display: 'flex', flexDirection: 'column', gap: '15px' }}>
            <li style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--text-secondary)' }}>
              <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.243-4.243a8 8 0 1111.314 0z"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
              <span>Kathmandu, Nepal</span>
            </li>
            <li style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--text-secondary)' }}>
              <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"/></svg>
              <span>+977 9864292613</span>
            </li>
            <li style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--text-secondary)' }}>
              <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/></svg>
              <a href="mailto:urbanstayhub@gmail.com" style={{ color: 'inherit', textDecoration: 'none' }}>urbanstayhub@gmail.com</a>
            </li>
          </ul>

          <div className="disclaimer-box" style={{ padding: '12px', gap: '8px' }}>
            <span className="disclaimer-icon" style={{ fontSize: '1.2rem' }}>⚠️</span>
            <p style={{ fontSize: '0.8rem' }}>
              <strong>Important Note:</strong> If any kind of scam or suspicious activity happens, please contact us immediately. We strictly verify owners but always remain vigilant.
            </p>
          </div>
        </div>

      </div>
      
      <div className="footer-bottom">
        <p>&copy; {new Date().getFullYear()} Urban Stay Hub. All rights reserved.</p>
      </div>
    </footer>
  );
};

export default Footer;
