import React from 'react';
import { HashRouter as Router, Route, Routes } from 'react-router-dom';
import MyNavbar from './components/Navbar';
import Home from './components/Home';
import Experience from './components/Experience';
import UniversityProjects from './components/UniversityProjects';
import PersonalProjects from './components/PersonalProjects';
import AtelierPDF from './components/AtelierPDF';
import Contact from './components/Contact';
import Footer from './components/Footer';

function App() {
  return (
    <Router>
      <MyNavbar />
      <main className="page">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/experience" element={<Experience />} />
          <Route path="/university-projects" element={<UniversityProjects />} />
          <Route path="/personal-projects" element={<PersonalProjects />} />
          <Route path="/atelier-pdf" element={<AtelierPDF />} />
          <Route path="/contact" element={<Contact />} />
        </Routes>
      </main>
      <Footer />
    </Router>
  );
}

export default App;
