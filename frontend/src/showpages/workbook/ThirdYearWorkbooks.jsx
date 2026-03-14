import React from 'react';
import Year from './Year';
import { useCart } from '../../cartcomponent/CartContext';

function ThirdYearWorkbooks() {
    const { cart, dispatch } = useCart();

    return (
        <Year
            year="Third"
            placeholder="Search for Third Year workbooks..."
            cart={cart}
            dispatch={dispatch}
        />
    );
}

export default ThirdYearWorkbooks;