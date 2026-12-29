import React from 'react';
import { Download, Truck, Shield, NotebookPen } from 'lucide-react';
import './WhyChoose.css';

const WhyChoose = () => {
  const benefits = [
    {
      icon: Download,
      title: 'Study Notes Access',
      description: 'Year-wise study notes, organised by subject'
    },
    {
      icon: Truck,
      title: 'Fast Physical Delivery',
      description: 'Doorstep delivery near KL University, Vijayawada'
    },
    {
      icon: Shield,
      title: 'Cash on Delivery',
      description: 'Pay in cash when your order is delivered'
    },
    {
      icon: NotebookPen,
      title: 'Capstone Diary Printing',
      description: 'Capstone diary printing and binding, in a ready-to-submit format'
    }
  ];

  return (
    <section className="why-choose-section">
      <div className="why-choose-container">
        <h2 className="why-choose-title">
          Why Choose PadhaiXpress?
        </h2>
        
        <div className="benefits-grid">
          {benefits.map((benefit, index) => (
            <div key={index} className="benefit-item">
              <div className="benefit-icon-container">
                <benefit.icon className="benefit-icon" />
              </div>
              <h3 className="benefit-title">
                {benefit.title}
              </h3>
              <p className="benefit-description">{benefit.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default WhyChoose;