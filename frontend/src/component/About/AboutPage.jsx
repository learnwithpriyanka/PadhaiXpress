import React from 'react';
import Hero from './Hero';
import Team from './Team';
import Footer from '../../Footer';

function AboutPage() {
  return ( 
    <div className="about-page-container">
      <Hero />
      <Team />
      <Footer />
    </div>
  );
}

export default AboutPage;