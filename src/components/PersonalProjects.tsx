import React from 'react';
import { Link } from 'react-router-dom';

const PersonalProjects: React.FC = () => {
  return (
    <>
      <h1 className="page-title">Personal projects</h1>
      <div className="projects">
        <article className="project card">
          <div className="project-body">
            <h3>Atelier PDF</h3>
            <ul className="chips small">
              <li>React</li>
              <li>TypeScript</li>
              <li>PDF.js</li>
              <li>pdf-lib</li>
              <li>JSZip</li>
              <li>AI</li>
            </ul>
            <p>
              A React and TypeScript PDF editor that runs in the browser. Import and merge PDFs or images, reorder,
              rotate, delete or extract pages, and add text, drawings, signatures, highlights, masks, frames or images.
              It also supports undo and redo, watermarks, page numbers, and exports to PDF, ZIP, PNG or text. Files are
              processed locally in your browser and are not uploaded.
            </p>
            <Link className="btn btn-primary" to="/atelier-pdf">
              Open Atelier PDF
            </Link>
          </div>
        </article>
      </div>
    </>
  );
};

export default PersonalProjects;
