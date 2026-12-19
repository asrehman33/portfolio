import React, { useEffect, useRef, useState } from 'react';

const projects = [
  { title: 'Series Tracker', img: 'serieTracker', tags: ['Symfony', 'Doctrine', 'OMDB API'],
    text: 'A series-tracking web app built with PHP and Symfony, styled with Tailwind and connected to the OMDB API. The project covered database design, importing and updating series data, and teamwork using Scrum.' },
  { title: 'Comput-R', img: 'comput-R', tags: ['C#', 'SQL', 'Python'],
    text: 'A data-analysis application combining C#, a SQL database, CSV datasets and Python. Mathematical analysis and charts were used to explore indicators such as emissions and recycling and compare their evolution by country.' },
  { title: 'Odomo', img: 'odomo', tags: ['Java', 'Teamwork'],
    text: 'A Java project to build an autonomous home-automation hub. The implementation used classes and two-dimensional arrays (matrices), with work covering planning, coding and documentation.' },
  { title: 'Biosphere7', img: 'Biosphere7', tags: ['Java', 'Game', 'AI'],
    text: 'A Java 2D game featuring an autonomous AI. The AI applies game rules to a two-dimensional board (matrix) and selects its best available action.' },
  { title: 'Virtual Machine', img: 'MachineVirtuelle', tags: ['Linux', 'Bash', 'Git'],
    text: 'Set up an Xubuntu virtual machine with the XFCE desktop as a Linux workstation. The work included system administration, Git configuration and a customized Bash prompt.' },
  { title: 'Database Creation', img: 'baseDeDonnée', tags: ['SQL', 'Data modeling'],
    text: 'Designed a SQL database from an entity-relationship schema, defining entities, associations and their properties. The project included writing queries and analyzing and checking the resulting data model.' },
  { title: 'Website Setup', img: 'siteWeb2', tags: ['HTML', 'CSS', 'UX'],
    text: 'Designed and built a responsive website for a beverage company using HTML and CSS. The work began with requirements gathering, personas and mockups, while considering legal constraints and usability.' },
  { title: 'SWOT / External diagnosis', img: 'DiagnosticExterne', tags: ['Business', 'Research'],
    text: 'Carried out an external diagnosis of a company and its economic and ecological environment. A functional analysis and SWOT identified strengths, weaknesses, opportunities and threats, supported by research and verification.' },
];

const UniversityProjects: React.FC = () => {
  const base = process.env.PUBLIC_URL;
  const [selectedProject, setSelectedProject] = useState<(typeof projects)[number] | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (selectedProject && dialog && !dialog.open) dialog.showModal();
  }, [selectedProject]);

  return (
    <>
      <h1 className="page-title">University projects</h1>
      <div className="projects">
        {projects.map((p) => (
          <article key={p.title} className="project card">
            <img src={`${base}/images/${p.img}.png`} alt={p.title} loading="lazy" />
            <div className="project-body">
              <h3>{p.title}</h3>
              <ul className="chips small">{p.tags.map((t) => <li key={t}>{t}</li>)}</ul>
              <p>{p.text}</p>
              <button className="btn btn-ghost project-summary-trigger" onClick={() => setSelectedProject(p)}>
                View project summary
              </button>
            </div>
          </article>
        ))}
      </div>
      <dialog
        ref={dialogRef}
        className="project-dialog"
        aria-labelledby="project-dialog-title"
        onClose={() => setSelectedProject(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        {selectedProject && (
          <div className="project-dialog-content">
            <button className="btn btn-ghost project-dialog-close" onClick={() => dialogRef.current?.close()} autoFocus>
              Close
            </button>
            <img src={`${base}/images/${selectedProject.img}.png`} alt="" className="project-dialog-image" />
            <h2 id="project-dialog-title">{selectedProject.title}</h2>
            <ul className="chips small">
              {selectedProject.tags.map((tag) => <li key={tag}>{tag}</li>)}
            </ul>
            <p>{selectedProject.text}</p>
          </div>
        )}
      </dialog>
    </>
  );
};

export default UniversityProjects;
