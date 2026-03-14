import React from 'react';
import Year from './Year';
import { useCart } from '../../cartcomponent/CartContext';

function SecondYearWorkbooks() {
    const { cart, dispatch } = useCart();

    return (
        <Year
            year="Second"
            placeholder="Search for Second Year workbooks..."
            cart={cart}
            dispatch={dispatch}
        />
    );
}

export default SecondYearWorkbooks;