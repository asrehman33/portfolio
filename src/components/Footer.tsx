import React from 'react';

const Icon = ({ d, label }: { d: string; label: string }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" role="img" aria-label={label} fill="currentColor">
    <path d={d} />
  </svg>
);

const LINKEDIN = 'M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.45v6.29zM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z';
const GITHUB = 'M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.26.8-.58v-2c-3.34.72-4.04-1.6-4.04-1.6-.55-1.4-1.33-1.76-1.33-1.76-1.09-.74.08-.73.08-.73 1.2.09 1.84 1.24 1.84 1.24 1.07 1.83 2.8 1.3 3.49 1 .1-.78.42-1.3.76-1.6-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.14-.3-.54-1.52.1-3.18 0 0 1-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.28-1.55 3.29-1.23 3.29-1.23.64 1.66.24 2.88.12 3.18.77.84 1.23 1.91 1.23 3.22 0 4.61-2.8 5.63-5.48 5.92.42.36.81 1.1.81 2.2v3.3c0 .32.2.7.82.58A12 12 0 0 0 12 .3z';
const MAIL = 'M2 5.5A1.5 1.5 0 0 1 3.5 4h17A1.5 1.5 0 0 1 22 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 2 18.5v-13zm2.2.5L12 11.9 19.8 6H4.2zM20 7.9l-7.4 5.6a1 1 0 0 1-1.2 0L4 7.9V18h16V7.9z';

const Footer: React.FC = () => (
  <footer className="footer">
    <div className="footer-inner">
      <p>© {new Date().getFullYear()} Asad-ur Rehman</p>
      <div className="socials">
        <a href="https://www.linkedin.com/in/asad-rehman-6a4393279/" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn">
          <Icon d={LINKEDIN} label="LinkedIn" />
        </a>
        <a href="https://github.com/asrehman33" target="_blank" rel="noopener noreferrer" aria-label="GitHub">
          <Icon d={GITHUB} label="GitHub" />
        </a>
        <a href="mailto:asad.rehman3011@gmail.com" aria-label="Email">
          <Icon d={MAIL} label="Email" />
        </a>
      </div>
    </div>
  </footer>
);

export default Footer;
