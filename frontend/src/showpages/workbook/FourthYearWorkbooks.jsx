import React from 'react';
import Year from './Year';
import { useCart } from '../../cartcomponent/CartContext';

function FourthYearWorkbooks() {
    const { cart, dispatch } = useCart();

    return (
        <Year
            year="Fourth"
            placeholder="Search for Fourth Year workbooks..."
            cart={cart}
            dispatch={dispatch}
        />
    );
}

export default FourthYearWorkbooks;