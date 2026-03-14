import React from 'react';
import Year from './Year';
import { useCart } from '../../cartcomponent/CartContext';

function FirstYearEvenSem() {
    const { cart } = useCart();

    return (
        <Year
            year="First"
            sem="Even"
            placeholder="Search for First Year Even Semester workbooks..."
            cart={cart}
        />
    );
}

export default FirstYearEvenSem;
