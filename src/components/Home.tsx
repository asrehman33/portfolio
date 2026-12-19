import React from 'react';
import { Link } from 'react-router-dom';

const stack = ['C / C++', 'Qt', 'Python', 'Java', 'React', 'Symfony', 'SQL', 'Bash / Linux', 'Git', 'Networks', 'Cybersecurity', 'Project management', 'CI/CD', 'Docker', 'Agile / Scrum', 'LabVIEW'];

const Home: React.FC = () => (
  <>
    <section className="hero">
      <div className="hero-text">
        <p className="hero-kicker">Available for a 12-week internship from May 24, 2027</p>
        <h1 className="gradient-text">Asad-ur Rehman</h1>
        <h2>Master's student in Networks & Computer Science</h2>
        <p className="hero-sub">
          I build software that controls real hardware: Qt interfaces and C drivers for optoelectronic products at
          AeroDIODE, while studying at Enseirb-Matmeca.
        </p>
        <div className="actions">
          <Link to="/experience" className="btn btn-primary">See my experience</Link>
          <a href={process.env.PUBLIC_URL + '/pdf/Asad-ur_REHMAN_CV.pdf'} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">Download CV</a>
        </div>
      </div>
      <img src={process.env.PUBLIC_URL + '/images/photo.png'} alt="Asad-ur Rehman" className="hero-photo" />
    </section>

    <section className="grid-2">
      <article className="card">
        <h2>About me</h2>
        <p>
          I'm in a three-year Master's apprenticeship, alternating between Enseirb-Matmeca (Networks & Computer Science)
          and AeroDIODE (R&D, software development). I like projects where code meets the real world and I'm always
          looking for new things to build.
        </p>
      </article>
      <article className="card">
        <h2>What I'm looking for</h2>
        <p>
          A 12-week internship in software engineering or network computing, starting May 24, 2027. I want to deepen
          my skills in networks and software development and contribute to innovative technical projects.
        </p>
      </article>
    </section>

    <section>
      <h2 className="section-title">Tech stack</h2>
      <ul className="chips">
        {stack.map((s) => <li key={s}>{s}</li>)}
      </ul>
    </section>
  </>
);

export default Home;
