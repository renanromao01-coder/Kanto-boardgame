import { DADOS, REGRAS } from './data';
import { Sprite } from './core/Sprite';

// Tela provisória da Etapa 0: confirma que dados e sprites carregam.
// As telas do jogo entram depois da aprovação da prévia (Etapa 2).
export function App() {
  return (
    <main className="base">
      <h1>Poke Jornada</h1>
      <p className="sub">Jogo de tabuleiro de Kanto · em construção</p>
      <div className="iniciais">
        {REGRAS.iniciais.map((id) => <Sprite key={id} id={id} size={88} />)}
      </div>
      <ul className="conta">
        <li>{DADOS.pokemon.length} Pokémon</li>
        <li>{Object.values(DADOS.rotas).flat().length} treinadores de Rota</li>
        <li>{DADOS.arena.length} treinadores da Arena</li>
        <li>{DADOS.lideres.length} Líderes de Ginásio</li>
        <li>{DADOS.eventos.length} Eventos · {DADOS.contratos.length} Contratos</li>
      </ul>
      <footer>Projeto de fã, sem fins lucrativos · Versão {__APP_VERSION__}</footer>
    </main>
  );
}
