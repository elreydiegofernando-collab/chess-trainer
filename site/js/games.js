// Famous games. You see how it came to the big moment, you guess the move, then you play the finish yourself.
// The moves are the real ones; scripts/test-road.mjs replays every game.
import { idea, plan, show, line, pick, lesson, after, book, turned } from './steps.js';

const NAMES = ['The game', 'What to watch', 'Use it yourself'];
// at: the number of moves played when the big moment comes. lead: how many moves you watch before it. take: how many moves the finish has.
function famous(id, name, moves, at, take, lead, about, watch, ask, says, ok, again) {
  const all = book(moves), now = after(all.slice(0, at)), list = all.slice(at, at + take), side = now.split(' ')[1];
  const q = ask.options.length && Array.isArray(ask.options[0]) ? plan(now, ask.say, ask.options) : pick(now, ask.say, ask.options, ask.right, ask.ok);
  return lesson(id, name, [
    { ...idea(...about), names: NAMES, say: 'A real game. This is what happened.' },
    show(after(all.slice(0, at - lead)), watch, all.slice(at - lead, at), { side }), q,
    line(now, list, says[0], ok, { says }),
  ], [line(now, list, 'Now from memory. Play the finish.', ok), turned(q, { say: again })], { big: now });
}

const LIST = [
  famous('g-opera', 'The opera game, 1858', 'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#', 18, 15, 8, [
    'Paul Morphy plays two noblemen in a box at the Paris opera. It takes him 17 moves.', 'Every move of his brings a new piece. The other side moves pawns and the queen, and the king never leaves the middle.', 'When you are ahead in pieces and his king is still in the middle, open lines. Do not wait.',
  ], 'You are White. Watch your pieces come out while his stay home.', { say: 'He pushed a pawn at your bishop. Do you step back?', options: [
    ['best', 'c3b5', 'No. Take the pawn with the knight', 'Two pawns and an open road to his king for one knight. Three of your pieces are ready, and none of his.'],
    ['also', 'g5f6', 'Take his knight first', 'Good, but the attack slows down and he gets to breathe.'],
    ['risky', 'c4d3', 'Step back', 'He keeps his pawns, gets his pieces out, and all your speed is gone.'],
  ] }, [
    'Knight takes the pawn. You are not going back.', 'Bishop takes back, with check. His knight has to stand in the way.', 'Castle long. Your king is safe, and the rook hits that knight in the same move.', 'Take it. His rook takes back, and it is stuck there.',
    'Your last piece joins. Everybody plays.', 'Take the rook, with check.', 'Now give the queen. He has to take her.', 'Rook to the last row.',
  ], 'Checkmate, with a rook and a bishop. All his other pieces are still there, and none of them helped.', 'Same idea, but you are Black. He hit your bishop with a pawn. What do you play?'),

  famous('g-reti', 'Mate in eleven moves, 1910', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Qd3 e5 dxe5 Qa5+ Bd2 Qxe5 O-O-O Nxe4 Qd8+ Kxd8 Bg5+ Kc7 Bd8#', 16, 5, 8, [
    'Richard Réti against Savielly Tartakower in Vienna. A quick game between two of the best players of their time.', 'He grabs a knight while his king still stands in the middle, on the same line as your rook.', 'A double check is the strongest check there is. The king has to move, whatever else he could take.',
  ], 'You are White. He takes and takes. Watch the line in front of his king.', { say: 'He just took your knight. What do you play?', options: [
    ['best', 'd3d8', 'Give the queen, with check', 'His king has to take her. Then your bishop moves with a double check, and he has nowhere to go.'],
    ['also', 'd1e1', 'Rook at the pinned knight', 'You win the knight back and stand a little better. But the game could be over now.'],
    ['risky', 'g1f3', 'Bring out a knight at his queen', 'He takes your bishop too, and you are the one who is losing.'],
  ] }, ['Queen all the way down, with check. He has only one move.', 'Bishop out. Check from the bishop and from the rook at the same time.', 'He went this way, so the bishop finishes it.'], 'Checkmate. Two pieces, eleven moves.', 'You are Black this time. He just took your knight. What do you play?'),

  famous('g-hunt', 'The king that walked across the board, 1912', 'd4 e6 Nf3 f5 Nc3 Nf6 Bg5 Be7 Bxf6 Bxf6 e4 fxe4 Nxe4 b6 Ne5 O-O Bd3 Bb7 Qh5 Qe7 Qxh7+ Kxh7 Nxf6+ Kh6 Neg4+ Kg5 h4+ Kf4 g3+ Kf3 Be2+ Kg2 Rh2+ Kg1 Kd2#', 20, 15, 7, [
    'Edward Lasker against George Alan Thomas in London. A friendly game, and one of the most famous finishes ever.', 'Your queen, bishop and two knights all look at his king. He has castled, but nobody stands next to him.', 'Follow the king. If every move is a check and he has one answer each time, you can count as far as you like.',
  ], 'You are White. Watch how many pieces look at h7.', { say: 'Four of your pieces look at his king. What do you play?', options: [
    ['best', 'h5h7', 'Give the queen on h7', 'He takes, and the knight gives a double check. He has to walk out, and he never gets back.'],
    ['also', 'e1g1', 'Castle first', 'You are a bit better, and safe. But the big chance is gone after one quiet move.'],
    ['risky', 'e5g6', 'Fork his queen and rook', 'He takes the knight and your attack is over. You gave a piece for very little.'],
  ] }, [
    'Queen takes, with check. He has to take her.', 'Knight takes, and it is a double check. He has to walk.', 'The other knight. Check, and he goes further out.', 'A pawn joins in.', 'Another pawn. He keeps walking.', 'Bishop back, with check. He is deep on your side now.', 'The rook gives check. One square left for him.', 'And the king himself opens the line. Castling long does it too.',
  ], 'Checkmate on g1. His king walked the whole board.', 'You are Black, and four of your pieces look at his king. What do you play?'),

  famous('g-immortal', 'The immortal game, 1851', 'e4 e5 f4 exf4 Bc4 Qh4+ Kf1 b5 Bxb5 Nf6 Nf3 Qh6 d3 Nh5 Nh4 Qg5 Nf5 c6 g4 Nf6 Rg1 cxb5 h4 Qg6 h5 Qg5 Qf3 Ng8 Bxf4 Qf6 Nc3 Bc5 Nd5 Qxb2 Bd6 Bxg1 e5 Qxa1+ Ke2 Na6 Nxg7+ Kd8 Qf6+ Nxf6 Be7#', 40, 5, 10, [
    'Adolf Anderssen against Lionel Kieseritzky in London, between two tournament games.', 'He takes a bishop, two rooks, and soon a queen. His own pieces never get out, and that is what counts.', 'Count the pieces that are near the king, not the ones on the side of the board.',
  ], 'You are White. He eats everything. Look at where his pieces end up.', { say: 'You are two rooks and a bishop behind. What do you have?', options: ['Nothing, I am lost', 'A draw', 'Checkmate in three'], right: 2, ok: 'Checkmate in three. His queen and bishop are far away in the corner, and three of your pieces stand around his king.' }, [
    'Knight takes the pawn, with check. He has one square.', 'Now the queen. He has to take her, and that pulls his last guard away.', 'And the bishop closes it.',
  ], 'Checkmate with three small pieces. He still has his queen and both rooks.', 'The colors are turned around, and you are Black. Two rooks and a bishop behind. What do you have?'),

  famous('g-evergreen', 'The evergreen game, 1852', 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O d3 Qb3 Qf6 e5 Qg6 Re1 Nge7 Ba3 b5 Qxb5 Rb8 Qa4 Bb6 Nbd2 Bb7 Ne4 Qf5 Bxd3 Qh5 Nf6+ gxf6 exf6 Rg8 Rad1 Qxf3 Rxe7+ Nxe7 Qxd7+ Kxd7 Bf5+ Ke8 Bd7+ Kf8 Bxe7#', 40, 7, 8, [
    'Anderssen again, this time against Jean Dufresne in Berlin.', 'He is about to checkmate you. But his king is in the middle, and it is your move.', 'When both kings are in danger, the one who gives checks wins. Look at every check before you defend.',
  ], 'You are White. He aims at your king. You aim at his.', { say: 'He will checkmate you next move. What do you do?', options: ['Take his queen', 'Block the line', 'Give the queen on d7'], right: 2, ok: 'Give the queen on d7. Every other move loses. He has to take her, and then the two bishops hunt him down.' }, [
    'Queen takes, with check. No time for anything else.', 'Bishop out, and it is a double check from the rook behind it.', 'The same bishop again. He has one square, or two that are just as bad.', 'And the other bishop.',
  ], 'Checkmate, one move before he would have done it to you.', 'You are Black now, and he will checkmate you next move. What do you do?'),

  famous('g-morphy', 'A queen for an open king, 1857', 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Bc5 O-O O-O Nxe5 Re8 Nxc6 dxc6 Bc4 b5 Be2 Nxe4 Nxe4 Rxe4 Bf3 Re6 c3 Qd3 b4 Bb6 a4 bxa4 Qxa4 Bd7 Ra2 Rae8 Qa6 Qxf3 gxf3 Rg6+ Kh1 Bh3 Rd1 Bg2+ Kg1 Bxf3+ Kf1 Bg2+', 33, 9, 10, [
    'Louis Paulsen against Paul Morphy in New York. Morphy was 20 years old.', 'White\'s queen side never moved. Two rooks and two bishops of yours all look at his king.', 'His king has one pawn wall. If you can break it with everybody ready, look at even the wildest move.',
  ], 'You are Black. Watch your rooks come to the middle line, one after the other.', { say: 'He offers to trade queens. What do you play?', options: [
    ['best', 'd3f3', 'Take the bishop with the queen', 'He takes her, and the wall in front of his king is gone. Rook and bishops do the rest.'],
    ['also', 'd3a6', 'Trade the queens', 'You are better in the ending too. But his king gets away.'],
    ['risky', 'd3f1', 'Give the queen on the other side', 'It looks the same, but his king takes her and there is no mate. Check that the wall really breaks.'],
  ] }, ['Queen takes the bishop. He has to take back.', 'Rook over, with check. He goes to the corner.', 'Bishop next to him. Mate is coming.', 'Bishop in, with check. He has to step out and back.', 'Take the pawn with a second check. The rook and the bishop take turns.'], 'He cannot stop it. White gave up a few moves later.', 'You are White this time, and he wants to trade queens. What do you play?'),

  famous('g-bauer', 'Two bishops for one king, 1889', 'f4 d5 e3 Nf6 b3 e6 Bb2 Be7 Bd3 b6 Nf3 Bb7 Nc3 Nbd7 O-O O-O Ne2 c5 Ng3 Qc7 Ne5 Nxe5 Bxe5 Qc6 Qe2 a6 Nh5 Nxh5 Bxh7+ Kxh7 Qxh5+ Kg8 Bxg7 Kxg7 Qg4+ Kh7 Rf3 e5 Rh3+ Qh6 Rxh6+ Kxh6 Qd7', 28, 15, 8, [
    'Emanuel Lasker, 20 years old, against Johann Bauer in Amsterdam. Five years later he was world champion.', 'Two bishops side by side, both looking at his castled king.', 'One bishop opens the door and the other takes it off. You need the queen close, and a rook that can come over.',
  ], 'You are White. Your knight steps in front of him, and he takes it.', { say: 'He took your knight. Do you just take back?', options: [
    ['best', 'd3h7', 'First take the pawn, with check', 'He has to take, and now your queen takes his knight with check. She is next to his king.'],
    ['also', 'e2h5', 'Take back with the queen', 'It is even again. He guards the pawn and lives.'],
    ['risky', 'f4f5', 'Open a line first', 'Too slow. You are a whole knight behind, and he takes a move to get safe.'],
  ] }, ['First bishop. He has to take it.', 'Queen takes the knight, with check.', 'Second bishop. If he does not take, your queen goes on.', 'Queen check. He cannot go back behind his pawns, because there are none.', 'Now the rook comes over the third row.', 'Rook check. He has to give his queen.', 'Take her.', 'And the quiet point: she hits both his bishops at once.'], 'Queen and pawns against scattered pieces, and one more piece falls.', 'You are Black, and he took your knight. Do you just take back?'),

  famous('g-steinitz', 'The rook nobody could take, 1895', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Nc3 d5 exd5 Nxd5 O-O Be6 Bg5 Be7 Bxd5 Bxd5 Nxd5 Qxd5 Bxe7 Nxe7 Re1 f6 Qe2 Qd7 Rac1 c6 d5 cxd5 Nd4 Kf7 Ne6 Rhc8 Qg4 g6 Ng5+ Ke8 Rxe7+ Kf8 Rf7+ Kg8 Rg7+ Kh8 Rxh7+', 42, 7, 10, [
    'Wilhelm Steinitz, the first world champion, against Curt von Bardeleben in Hastings.', 'His king never got away from the middle line. One rook walks down his row, and he can never take it.', 'When his pieces are tied to guarding each other, a piece of yours can stand where it should not be able to.',
  ], 'You are White. A pawn gift, and then the knight jumps in.', { say: 'All your pieces are hit or hitting something. What is the move?', options: ['Trade the queens', 'Rook takes the knight, with check', 'Knight back to safety'], right: 1, ok: 'Rook takes. If the king takes it, he loses his queen. If the queen takes, his rook falls with check.' }, [
    'Rook takes, with check. He steps aside, because taking it loses.', 'The same rook goes on, with check again.', 'And again. If the king takes, his queen falls with check.', 'And once more.',
  ], 'He walked out of the room. It is mate in a few moves, and White showed it to the people watching.', 'You are Black, and everything is hitting everything. What is the move?'),

  famous('g-rubin', 'Five pieces on fire, 1907', 'd4 d5 Nf3 e6 e3 c5 c4 Nc6 Nc3 Nf6 dxc5 Bxc5 a3 a6 b4 Bd6 Bb2 O-O Qd2 Qe7 Bd3 dxc4 Bxc4 b5 Bd3 Rd8 Qe2 Bb7 O-O Ne5 Nxe5 Bxe5 f4 Bc7 e4 Rac8 e5 Bb6+ Kh1 Ng4 Be4 Qh4 g3 Rxc3 gxh4 Rd2 Qxd2 Bxe4+ Qg2 Rh3', 43, 7, 8, [
    'Georg Rotlewi against Akiba Rubinstein in Lodz.', 'Both your bishops look at his king, both rooks own a line, and the knight and queen are next to him.', 'One of his pieces holds it all together. Find that one, and take it away, whatever it costs.',
  ], 'You are Black. Every one of your pieces finds a line to his king.', { say: 'He attacks your queen with a pawn. What do you play?', options: [
    ['best', 'c8c3', 'Leave her. Rook takes the knight', 'That knight guarded his bishop on e4, the only thing between your bishop and his king.'],
    ['also', 'h4e7', 'Bring the queen back', 'You are still clearly better. But the win was there now.'],
    ['risky', 'd8d2', 'The other rook goes in first', 'Right idea, wrong order. The knight still guards the bishop, and he holds.'],
  ] }, ['Rook takes the knight. Let him have the queen.', 'Now the other rook goes in and hits his queen.', 'Bishop takes, with check. His queen has to block.', 'And the quiet one. Mate on h2 is coming, and he cannot stop it.'], 'He gave up here. You gave a queen and a rook, and his king has nowhere to go.', 'You are White, and he attacks your queen with a pawn. What do you play?'),

  famous('g-century', 'The game of the century, 1956', 'Nf3 Nf6 c4 g6 Nc3 Bg7 d4 O-O Bf4 d5 Qb3 dxc4 Qxc4 c6 e4 Nbd7 Rd1 Nb6 Qc5 Bg4 Bg5 Na4 Qa3 Nxc3 bxc3 Nxe4 Bxe7 Qb6 Bc4 Nxc3 Bc5 Rfe8+ Kf1 Be6 Bxb6 Bxc4+ Kg1 Ne2+ Kf1 Nxd4+ Kg1 Ne2+ Kf1 Nc3+ Kg1 axb6', 33, 13, 8, [
    'Donald Byrne against Bobby Fischer in New York. Fischer was 13 years old.', 'White never castled. His king on f1 is one step from your pieces.', 'A bishop and a knight can take turns giving check, and pick up something each time. It is called the windmill.',
  ], 'You are Black. Watch your knight jump around in his position.', { say: 'He attacks your queen with the bishop. What do you play?', options: ['Trade the queens', 'Move her to safety', 'Leave her, and go after his bishop'], right: 2, ok: 'Leave her. If he takes, your bishop and knight check him again and again, and take everything on the way.' }, [
    'Bishop back to the middle, at his bishop. The queen stays where she is.', 'He took her. Now take the bishop, with check.', 'Knight check. He steps back.', 'The knight takes a pawn, and the bishop gives check behind it.', 'Back with check.', 'And again, this time at his rook.', 'Now take his other bishop. You have two bishops and pawns for the queen, and his rook on d1 is next.',
  ], 'He has a queen, and you have the whole army. It wins the game later on.', 'You are White, and he attacks your queen with his bishop. What do you play?'),

  famous('g-kingwalk', 'The king goes to war, 1991', 'e4 Nf6 e5 Nd5 d4 d6 Nf3 g6 Bc4 Nb6 Bb3 Bg7 Qe2 Nc6 O-O O-O h3 a5 a4 dxe5 dxe5 Nd4 Nxd4 Qxd4 Re1 e6 Nd2 Nd5 Nf3 Qc5 Qe4 Qb4 Bc4 Nb6 b3 Nxc4 bxc4 Re8 Rd1 Qc5 Qh4 b6 Be3 Qc6 Bh6 Bh8 Rd8 Bb7 Rad1 Bg7 R8d7 Rf8 Bxg7 Kxg7 R1d4 Rae8 Qf6+ Kg8 h4 h5 Kh2 Rc8 Kg3 Rce8 Kf4 Bc8 Kg5', 60, 7, 8, [
    'Nigel Short against Jan Timman in Tilburg.', 'His pieces are tied up: the rooks guard, the queen guards. Nothing of his is free to attack.', 'If he truly has no checks and no plan, even your king can join the attack. Look twice before you try it.',
  ], 'You are White. See how he ends up with nothing to move.', { say: 'His king is locked in, but you need one more piece to finish. Who comes?', options: ['A pawn', 'The rook', 'The king'], right: 2, ok: 'The king. He walks all the way up to g5, and nothing can stop him.' }, [
    'First step up. It looks like nothing.', 'Keep walking. He can only move his rook back and forth.', 'Into the open. Look: nothing of his can hurt you.', 'All the way. Next comes the h6 square, and mate on g7.',
  ], 'He gave up. The king was the last attacker.', 'You are Black. His king is locked in, and you need one more piece. Who comes?'),

  famous('g-kasparov', 'The hunt across the board, 1999', 'e4 d6 d4 Nf6 Nc3 g6 Be3 Bg7 Qd2 c6 f3 b5 Nge2 Nbd7 Bh6 Bxh6 Qxh6 Bb7 a3 e5 O-O-O Qe7 Kb1 a6 Nc1 O-O-O Nb3 exd4 Rxd4 c5 Rd1 Nb6 g3 Kb8 Na5 Ba8 Bh3 d5 Qf4+ Ka7 Rhe1 d4 Nd5 Nbxd5 exd5 Qd6 Rxd4 cxd4 Re7+ Kb6 Qxd4+ Kxa5 b4+ Ka4 Qc3', 46, 9, 8, [
    'Garry Kasparov against Veselin Topalov in Wijk aan Zee. Many people call it the best game ever played.', 'One rook goes, then the other one. Each gift pulls his king a step further out.', 'You do not have to see it all. If he has only one or two answers each time, the king in the open is worth the risk.',
  ], 'You are White. He wants to trade queens, and he thinks he is safe.', { say: 'He offers the queens. What does the best player in the world do?', options: ['Trade them', 'Give a rook on d4', 'Move the queen away'], right: 1, ok: 'Give a rook. If he takes it, the second rook comes in with check, and his king has to run through the whole board.' }, [
    'Rook takes the pawn.', 'The other rook goes in, with check. If he takes it, your queen comes in and it ends in mate.', 'Queen in, with check. He takes your knight to get away.', 'Pawn check. He has to walk to your side of the board.', 'A quiet move, with mate coming. There is no way back for him.',
  ], 'He ran on for a while, and lost.', 'You are Black, and he offers the queens. What do you do?'),
];

export const GAMES = [{ name: 'Famous games', about: 'Guess the move that made them famous, then play the finish with your own hands.', open: true, lessons: LIST.map((l) => ({ ...l, fen: l.big })) }];
