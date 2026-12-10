import { useEffect, useState } from 'react';
import { ouvirFalhas } from '@/lib/banco';

/** Aviso de que algo não foi salvo. Some sozinho. */
export function Aviso() {
    const [texto, setTexto] = useState('');
    useEffect(() => ouvirFalhas(setTexto), []);
    useEffect(() => {
        if (!texto) return;
        const t = setTimeout(() => setTexto(''), 6000);
        return () => clearTimeout(t);
    }, [texto]);
    return texto ? <div className="aviso" role="alert">{texto}</div> : null;
}
