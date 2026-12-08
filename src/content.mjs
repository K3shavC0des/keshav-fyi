export const identity = { name: 'Keshav Kumar', email: 'me@keshav.fyi', portfolio: 'https://portfolio.keshav.fyi', canonical: 'https://keshav.fyi', description: "Explore Keshav Kumar’s digital ecosystem — software, research, experiments, projects, and ideas across computing, artificial intelligence, and technology." };
// Activate future destinations only after checking both availability and content.
export const ecosystem = [
  {name:'Portfolio', icon:'◈', description:'The journey so far. Projects, experiences, and accomplishments across technology and sport.', url:identity.portfolio, status:'available', order:1},
  {name:'Lab', icon:'⌘', description:'A place to ask what if. Experiments, research, and prototypes taking shape.', url:'https://lab.keshav.fyi', status:'planned', order:2},
  {name:'Apps', icon:'⊞', description:'Ideas you can use. Software and small tools for interesting problems.', url:'https://apps.keshav.fyi', status:'planned', order:3},
  {name:'Notes', icon:'≋', description:'Thinking out loud. Things learned, questions explored, and observations worth keeping.', url:'https://notes.keshav.fyi', status:'planned', order:4}
];
// Add verified {name, url} entries here. No guessed social profiles.
export const socials = [];
// STRAIGHT remains unpublished until its name and details can be verified.
export const featured = [];
