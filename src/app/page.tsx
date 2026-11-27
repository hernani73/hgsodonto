import { redirect } from 'next/navigation';

// O sistema abre sempre na agenda. O painel fica em /painel.
export default function Home() {
  redirect('/agenda');
}
