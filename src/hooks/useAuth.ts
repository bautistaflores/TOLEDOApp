import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type { Perfil } from '../types';

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session?.user) {
        cargarPerfil(session.user.id);
      } else {
        setLoading(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      if (newSession?.user) {
        cargarPerfil(newSession.user.id);
      } else {
        setPerfil(null);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  async function cargarPerfil(userId: string) {
    const { data } = await supabase
      .from('perfiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (data) setPerfil(data);
    setLoading(false);
  }

  async function signOut() {
    await supabase.auth.signOut();
  }

  function actualizarNombreLocal(nuevoNombre: string) {
    setPerfil((prev) =>
      prev ? { ...prev, nombre: nuevoNombre } : prev
    );
  }
  
  return {
    session,
    user: session?.user ?? null,
    perfil,
    loading,
    signOut,
    actualizarNombreLocal,
  };
}