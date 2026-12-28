import React from 'react'
import Hero from './hero';
 import Footer from '../../Footer';
import Hero1 from './hero1';
import WhyChoose  from './WhyChoose';
import SpecialOfferBanner from '../../components/SpecialOfferBanner';

function Homepage() {
    return ( 
        <div className="homepage-bg">
           <Hero1/>
            <SpecialOfferBanner/>
            <Hero/>
            <WhyChoose/>
            <Footer/>
        </div>
     );
}

export default Homepage;