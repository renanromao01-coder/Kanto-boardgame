import { useState } from 'react';
import { DADOS } from '../data';
import { IconeItem, Retrato, retratoLider, retratoRocket, Sprite } from './comum';

interface Pagina { t: string; ic: JSX.Element; itens: (string | JSX.Element)[] }

const PAGINAS: Pagina[] = [
  {
    t: 'Objetivo', ic: <Sprite id={25} size={64} />, itens: [
      'Você é um treinador em Kanto. Atravesse 3 Áreas, vença 3 Ginásios e depois a Elite.',
      'Modo solo: sobreviva às 3 Áreas, conquiste as 3 Insígnias e vença a Elite para ser Campeão.',
      'Multijogador local (2 a 4, no mesmo celular): quando sobra só 1 treinador com Pokémon de pé, ele é o Treinador Mais Apto. O grupo pode encerrar ali ou continuar até a Elite.',
      'Se todos os seus Pokémon forem nocauteados num confronto, a sua jornada termina.',
      'Modos: Jornada completa (as regras do tabuleiro); Jornada acelerada (Ginásios com 3/5/7★, começa com ₽800 e as Rotas dão +1★); Limite de rodadas (15, 20 ou 25: no solo, vire Campeão antes do fim; no multijogador, vence o melhor placar: Campeão, etapa da Elite, Insígnias, Prestígio e dinheiro).',
      'Falência: toda vez que o seu dinheiro chega a ₽0 conta 1 falência. Na 2ª, a jornada termina. Sem dinheiro para curar, o Poké Center faz uma Cura de emergência de graça (1 Pokémon até a metade do HP).',
    ],
  },
  {
    t: 'O turno', ic: <Retrato src="./treinadores/oak.png" size={64} />, itens: [
      'Cada turno tem 3 ações. Entrar num confronto, curar no Centro, uma visita ao Mart, explorar ou usar item fora do combate gastam 1 ação.',
      'Dentro do confronto, os golpes não gastam ações: a luta vai até o fim.',
      'Evoluir e Dominar não gastam ação. Encerrar o turno é grátis (na Cidade de Pallet ou no botão do topo).',
      'Uma rodada termina quando todos jogaram. A cada 3 rodadas, as Rotas e as áreas de captura recebem reforço. O Mart repõe as vagas a cada rodada.',
    ],
  },
  {
    t: 'O mapa da Área', ic: <IconeItem nome="Poké Ball" size={64} />, itens: [
      'Rotas 1 e 2: 3 treinadores cada. Vencer dá dinheiro e Prestígio (★).',
      'Áreas de captura: só depois de vencer os 3 treinadores da Rota. A 1ª ida a cada área é livre.',
      'Poké Center cura; Poké Mart vende 3 itens por vez (limite de itens de combate 2/3/4 por Área).',
      'Ginásio: exige Prestígio mínimo (4/7/10) e taxa. Arena: opcional, cobra entrada e consome Prestígio, mas paga bem.',
      'O Prestígio é da Área: zera quando você avança. No multijogador, quem está na mesma Área divide o mesmo mapa.',
    ],
  },
  {
    t: 'Combate', ic: <Sprite id={6} size={64} />, itens: [
      'Quem tem mais VEL age primeiro; golpe com Prioridade sai antes.',
      'Super efetivo soma 1D6 ao dano; pouco efetivo tira 1D6 (mínimo 1); imunidade não causa dano.',
      'O 3º uso do mesmo golpe contra o mesmo alvo causa −3 e perde o efeito extra.',
      'Status (Veneno, Queimadura, Paralisia, Sono, Congelamento) duram até 3 rodadas.',
      'Fuga: 4+ contra selvagens, Rotas e Recrutas (a 1ª tentativa é garantida). Arena 5+/6/6. Ginásio e chefes: só a Rendição, que é única na partida.',
      'Toque no ? dentro do combate para ver as regras a qualquer momento.',
    ],
  },
  {
    t: 'Captura e evolução', ic: <Sprite id={133} size={64} />, itens: [
      'Básico: qualquer Ball. 2º estágio: Great ou melhor. 3º estágio e lendários: Ultra ou melhor. Master Ball sempre captura.',
      'Quanto menos HP o selvagem tem, mais fácil. Sono ou Paralisia ajudam +1.',
      'A equipe tem no máximo 4 Pokémon.',
      'Cada Pokémon tem uma missão. Cumprida, você escolhe: Evoluir (continua a linha) ou Dominar (vira a carta, fica mais forte e a linha termina). O HP enche nos dois casos.',
      'Muitos Dominados ganham uma habilidade (ex.: "1º super efetivo +2", "Veneno causa 4"). Ela age sozinha no combate; "1º" e "1×" valem uma vez por confronto.',
    ],
  },
  {
    t: 'Ginásio e Insígnias', ic: <Retrato src={retratoLider('Brock')} size={64} />, itens: [
      'O Líder escolhe o melhor golpe e usa itens. Na Área I ele usa 1 Pokémon, na II 2 e na III 3.',
      'Conquistas (só o primeiro jogador a cumprir ganha): Pioneiro, Vitória Perfeita (sem nocaute), Equipe Preparada (3+ de pé) e Segunda Chance (primeiro a se render).',
      'Alguns prêmios são Encontros especiais (Lapras, Eevee, Ditto, Charmander): use na Cidade de Pallet.',
    ],
  },
  {
    t: 'Eventos e Equipe Rocket', ic: <Retrato src={retratoRocket('Giovanni')} size={64} />, itens: [
      'Sempre que alguém conquista uma Insígnia, compra 1 Evento. Pessoal vale só para quem comprou; Global vale para todos até o próximo Evento.',
      'A Equipe Rocket não dá Prestígio. Recrutas usam só o golpe ☆; Executivos e Giovanni escolhem entre os 4 golpes e não deixam fugir.',
      'Giovanni ocupa um local do mapa. Quem quiser usar aquele local enfrenta Giovanni ou paga ₽400 e o manda para outro lugar. Vencer: ₽700 + Ultra Ball.',
    ],
  },
  {
    t: 'Contratos de Pesquisa', ic: <IconeItem nome="Master Ball" size={64} />, itens: [
      'Cada treinador começa com 2 Contratos. O progresso aparece na Cidade de Pallet e é marcado sozinho.',
      'Concluído o Contrato, ative no início de um turno futuro, antes da 1ª ação (não gasta ação). Ele compra 1 Evento Especial.',
      ...DADOS.contratos.map((c) => <><b>{c.nome}:</b> {c.objetivo.replace(/ Enquanto incompleto.*$/, '')}</>),
      'Investigador Rocket em andamento: na Cidade de Pallet dá para gastar 1 ação investigando e enfrentar um Recruta.',
    ],
  },
  {
    t: 'Eventos Especiais', ic: <Sprite id={144} size={64} />, itens: [
      'Os Eventos Especiais trazem lendários: Articuno, Zapdos e Moltres a partir da 2ª Insígnia; Mew a partir da 3ª.',
      'Quem ativou o Contrato coloca o lendário numa das áreas de captura da sua Área. Ele fica público: qualquer treinador pode tentar.',
      'Lendários escolhem entre os 4 golpes e só são capturados com Ultra Ball ou Master Ball. Se não for capturado no 1º encontro, ele volta a se esconder no baralho daquela área.',
      'Mewtwo: depois da 3ª Insígnia e antes do 1º confronto da Elite, desafio opcional na Liga Pokémon. Uma tentativa por treinador.',
    ],
  },
  {
    t: 'Elite e duelo final', ic: <Sprite id={149} size={64} />, itens: [
      'Depois da 3ª Insígnia, não há Rotas, Centro, Mart nem Arena. Antes da Elite ainda dá para usar as áreas de captura.',
      'Ao entrar na Elite, a Cura da Liga recupera toda a equipe. Depois, os 3 Líderes em sequência, com equipe completa. HP, nocautes e itens continuam entre os confrontos.',
      'Sem fuga e sem Rendição. Limite de 5 itens de combate.',
      'Se mais de um treinador completar a Elite, há duelo final: cada um escolhe a jogada sem ver a do outro, passando o celular.',
    ],
  },
  {
    t: 'Multijogador no mesmo celular', ic: <Retrato src="./treinadores/red.png" size={64} />, itens: [
      'No fim de cada turno aparece a tela "Passe o celular para…". Só toque quando o próximo jogador estiver com o aparelho.',
      'A aba Jogadores mostra Área, Insígnias, dinheiro e equipe de todos.',
      'O Mart, a Arena, os Eventos, Giovanni e as Conquistas de Ginásio são compartilhados. Rotas e áreas de captura são de cada Área.',
    ],
  },
];

export function Tutorial({ fechar }: { fechar: () => void }) {
  const [k, setK] = useState(0);
  const p = PAGINAS[k];
  return (
    <div className="janelinha tutorial" onClick={(e) => { if (e.target === e.currentTarget) fechar(); }}>
      <div>
        <div className="tut-topo">{p.ic}<div><small>Como jogar · {k + 1}/{PAGINAS.length}</small><h3>{p.t}</h3></div></div>
        <ul className="regras">{p.itens.map((x, i) => <li key={i}>{x}</li>)}</ul>
        <div className="tut-pontos">{PAGINAS.map((_, i) => <button key={i} aria-label={`Página ${i + 1}`} className={i === k ? 'on' : ''} onClick={() => setK(i)} />)}</div>
        <div className="botoes-linha">
          <button className="btn" onClick={k ? () => setK(k - 1) : fechar}>{k ? '← Anterior' : 'Fechar'}</button>
          <button className="btn a" onClick={k < PAGINAS.length - 1 ? () => setK(k + 1) : fechar}>{k < PAGINAS.length - 1 ? 'Próxima →' : 'Começar a jogar'}</button>
        </div>
      </div>
    </div>
  );
}
