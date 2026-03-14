import React from 'react';
import Year from './Year';
import { useCart } from '../../cartcomponent/CartContext';

function FirstYearWorkbooks() {
    const { cart, dispatch } = useCart();

    return (
        <Year
            year="First"
            placeholder="Search for First Year workbooks..."
            cart={cart}
            dispatch={dispatch}
        />
    );
}

export default FirstYearWorkbooks;