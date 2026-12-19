import React from 'react';

const jobs = [
  {
    role: 'R&D Apprenticeship in Software Development',
    org: 'AeroDIODE',
    img: 'aerodiode',
    date: 'Sept 2025 – Aug 2028',
    length: '3 years',
    points: [
      'Enhance the software interface (Qt in C++) and DLLs (C) that control a range of optoelectronic products, including Ethernet communication support.',
      'Document technical specifications and best practices to support future development.',
      'Work with cross-functional teams to integrate new features and keep them compatible with existing systems.',
    ],
  },
  {
    role: 'Software Development Apprenticeship',
    org: 'AeroDIODE',
    img: 'aerodiode',
    date: 'Sept 2024 – Aug 2025',
    length: '1 year',
    points: [
      'Developed a software interface to automatically test an integrated circuit.',
      'Added support for multi-board configurations and Ethernet communication.',
      'Built a new interface to configure and view data from photodiode cards.',
    ],
  },
  {
    role: 'Software Development Internship',
    org: 'AeroDIODE',
    img: 'aerodiode',
    date: 'April 2024 – June 2024',
    length: '12 weeks',
    points: [
      'Modernized the user interface developed with Qt (C++).',
      'Added a light / dark theme switch and window resizing.',
      'Adapted the interface to screen DPI for better readability across devices.',
    ],
  },
  {
    role: 'Catering Assistant',
    org: 'Robert Picqué Hospital, Bordeaux',
    date: 'Jul 2024 – Aug 2024',
    length: '2 months',
    points: ['Dishwasher, waiter and meal line preparer in a demanding environment: speed, attention to detail and teamwork.'],
  },
];

const skills: [string, string[]][] = [
  ['Programming', ['C / C++', 'Java', 'Python', 'Bash (Linux)', 'C#']],
  ['Web', ['HTML / CSS / JS', 'PHP', 'Node.js', 'React', 'Symfony', 'Vue.js', 'Bootstrap', 'Tailwind']],
  ['Databases', ['SQL', 'MySQL', 'phpMyAdmin', 'SQL Server', 'MongoDB']],
  ['Tools', ['Qt Creator', 'Visual Studio', 'IntelliJ', 'Git / GitLab / GitHub', 'LabVIEW', 'Draw.io', 'Canva']],
  ['Languages', ['English (technical)', 'French (native)', 'Urdu (advanced)']],
];

const Experience: React.FC = () => (
  <>
    <h1 className="page-title">Experience</h1>
    <ol className="timeline">
      {jobs.map((j) => (
        <li key={j.date} className="timeline-item card">
          <div className="timeline-head">
            <div className="timeline-info">
              <h3>{j.role}</h3>
              <div className="org-row">
                <p className="org">{j.org}</p>
                {j.img && (
                  <img src={`${process.env.PUBLIC_URL}/images/${j.img}.png`} alt={j.org} className="org-logo" loading="lazy" />
                )}
              </div>
            </div>
            <p className="date">{j.date}<span>{j.length}</span></p>
          </div>
          <ul>{j.points.map((p) => <li key={p}>{p}</li>)}</ul>
        </li>
      ))}
    </ol>

    <h2 className="section-title">Education</h2>
    <div className="grid-2">
      <article className="card">
        <div className="education-heading">
          <h3>Master's degree, Enseirb-Matmeca</h3>
          <img src={`${process.env.PUBLIC_URL}/images/enseirb-matmeca.png`} alt="Enseirb-Matmeca" className="education-logo" loading="lazy" />
        </div>
        <p className="org">Bordeaux · 2025 – 2028</p>
        <p>Three-year apprenticeship in Networks & Computer Science: software and systems development, networks and architectures, cybersecurity, data management, project engineering.</p>
      </article>
      <article className="card">
        <div className="education-heading">
          <h3>B.U.T. Computer Science, UIT</h3>
          <img src={`${process.env.PUBLIC_URL}/images/but-info.svg`} alt="UIT" className="education-logo" loading="lazy" />
        </div>
        <p className="org">Bordeaux · 2022 – 2025</p>
        <p>Application development: design, development, validation and cybersecurity.</p>
      </article>
    </div>

    <h2 className="section-title">Skills</h2>
    <div className="skills">
      {skills.map(([title, items]) => (
        <div key={title} className="card">
          <h3>{title}</h3>
          <ul className="chips">{items.map((i) => <li key={i}>{i}</li>)}</ul>
        </div>
      ))}
    </div>
  </>
);

export default Experience;
