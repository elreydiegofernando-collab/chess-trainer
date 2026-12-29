// Famous games. You see how it came to the big moment, you guess the move, then you play the finish yourself.
// The moves are the real ones; scripts/test-road.mjs replays every game.
import { idea, plan, show, line, pick, lesson, after, book, turned } from './steps.js';

const NAMES = ['The game', 'What to watch', 'Use it yourself'];
// at: the number of moves played when the big moment comes. lead: how many moves you watch before it. take: how many moves the finish has.
function famous(id, name, moves, at, take, lead, about, watch, ask, says, ok, again, takes = []) {
  const all = book(moves), now = after(all.slice(0, at)), list = all.slice(at, at + take), side = now.split(' ')[1];
  const q = ask.options.length && Array.isArray(ask.options[0]) ? plan(now, ask.say, ask.options) : pick(now, ask.say, ask.options, ask.right, ask.ok);
  return lesson(id, name, [
    { ...idea(...about), names: NAMES, say: 'A real game. This is what happened.' },
    show(after(all.slice(0, at - lead)), watch, all.slice(at - lead, at), { side }), q,
    line(now, list, says[0], ok, { says }),
    // What happens if he takes: [his move, the finish, what to say, the end].
    ...takes.map(([his, finish, say, end]) => line(after([...all.slice(0, at + take), his]), finish, say, end)),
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

  famous('g-reykjavik', 'The quiet move, 1972', 'c4 e6 Nf3 d5 d4 Nf6 Nc3 Be7 Bg5 O-O e3 h6 Bh4 b6 cxd5 Nxd5 Bxe7 Qxe7 Nxd5 exd5 Rc1 Be6 Qa4 c5 Qa3 Rc8 Bb5 a6 dxc5 bxc5 O-O Ra7 Be2 Nd7 Nd4 Qf8 Nxe6 fxe6 e4 d4 f4 Qe7 e5 Rb8 Bc4 Kh8 Qh3 Nf8 b3 a5 f5 exf5 Rxf5 Nh7 Rcf1 Qd8 Qg3 Re7 h4 Rbb7 e6 Rbc7 Qe5 Qe8 a4 Qd8 R1f2 Qe8 R2f3 Qd8 Bd3 Qe8 Qe4 Nf6 Rxf6 gxf6 Rxf6 Kg8 Bc4 Kh8 Qf4', 74, 7, 8, [
    'Bobby Fischer against Boris Spassky in Reykjavik, game 6 of the match for the world title. Spassky joined the crowd and clapped.', 'All of his pieces guard, and all of yours attack. The two strong pawns in the middle take his room away.', 'When every piece of his is tied to a job, take away one guard. The rest falls by itself.',
  ], 'You are White. He can only wait. Watch your last pieces come in.', { say: 'His knight came to f6 to help. What do you play?', options: [
    ['best', 'f5f6', 'Give a rook for that knight', 'It was the last guard of his king. The other rook comes in right behind it.'],
    ['also', 'e4f4', 'Queen behind the rook', 'Also winning. But the hammer is there right now.'],
    ['risky', 'h4h5', 'Push the edge pawn', 'It gives him one free move, and he gets out of it.'],
  ] }, ['Rook takes the knight.', 'The second rook. Now nobody guards his king.', 'Bishop back to the long line, aimed at the king.', 'And the queen comes. He gave up here.'], 'Mate is coming and nothing stops it.', 'You are Black, and his knight came to f3 to help. What do you play?'),

  famous('g-machine', 'The machine gives a knight, 1997', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7 Ng5 Ngf6 Bd3 e6 N1f3 h6 Nxe6 Qe7 O-O fxe6 Bg6+ Kd8 Bf4 b5 a4 Bb7 Re1 Nd5 Bg3 Kc8 axb5 cxb5 Qd3 Bc6 Bf5 exf5 Rxe7 Bxe7 c4', 14, 7, 8, [
    'The computer Deep Blue against Garry Kasparov in New York, the last game of the match. It was over after 19 moves.', 'He asked your knight to leave with a pawn. His king is in the middle, and his queen and bishop stand in each other\'s way.', 'A gift works when his king stays in the middle and your pieces come out with every move.',
  ], 'You are White. He just hit your knight with a pawn.', { say: 'Your knight is hit. Where does it go?', options: [
    ['best', 'g5e6', 'Take the pawn next to his king', 'He gets a knight, but his king gets stuck in the middle for the rest of the game.'],
    ['also', 'g5e4', 'Back to the middle', 'Safe and even. But he castles, and nothing is left of your lead.'],
    ['risky', 'g5f7', 'Take the other pawn', 'His king takes it and simply walks to safety. It is the wrong pawn.'],
  ] }, ['Take the pawn in front of his king.', 'No hurry. Castle, and let the knight hang.', 'Now the check. His king has to walk.', 'And the bishop takes the last quiet line away.'], 'His king never found a home. A few moves later it was over.', 'You are Black, and your knight is hit. Where does it go?'),

  famous('g-zug', 'He has no move left, 1923', 'd4 Nf6 c4 e6 Nf3 b6 g3 Bb7 Bg2 Be7 Nc3 O-O O-O d5 Ne5 c6 cxd5 cxd5 Bf4 a6 Rc1 b5 Qb3 Nc6 Nxc6 Bxc6 h3 Qd7 Kh2 Nh5 Bd2 f5 Qd1 b4 Nb1 Bb5 Rg1 Bd6 e4 fxe4 Qxh5 Rxf2 Qg5 Raf8 Kh1 R8f5 Qe3 Bd3 Rce1 h6', 39, 11, 8, [
    'Friedrich Samisch against Aron Nimzowitsch in Copenhagen. At the end White had a full army and no good move.', 'You give a knight for two pawns and one open line. His pieces are home, but they step on each other\'s feet.', 'You do not always need checks. If all his moves are bad, a quiet pawn move wins.',
  ], 'You are Black. He opens the line to your knight and thinks he wins it.', { say: 'He attacks your knight on the edge. What do you do?', options: [
    ['best', 'f5e4', 'Let it go, take the pawn', 'He takes the knight, and your rook gets to f2, deep in his house. He never gets it out again.'],
    ['also', 'h5g3', 'Give it for a pawn', 'You get something for it, and you are fine. But the other way wins.'],
    ['risky', 'h5f4', 'Jump into the middle', 'He just takes it, and you have nothing for it.'],
  ] }, ['Take the pawn. He may have the knight.', 'The rook goes deep.', 'The other one behind it.', 'Close the net around his queen.', 'And his rooks are locked in.', 'A tiny pawn move. Now he has to move, and every move loses something.'], 'White gave up. Not one check, and he could not move.', 'You are White this time. He attacks your knight on the edge. What do you do?'),

  famous('g-tal', 'The queen takes on f7, 1959', 'e4 c6 d3 d5 Nd2 e5 Ngf3 Nd7 d4 dxe4 Nxe4 exd4 Qxd4 Ngf6 Bg5 Be7 O-O-O O-O Nd6 Qa5 Bc4 b5 Bd2 Qa6 Nf5 Bd8 Qh4 bxc4 Qg5 Nh5 Nh6+ Kh8 Qxh5 Qxa2 Bc3 Nf6 Qxf7 Qa1+ Kd2 Rxf7 Nxf7+ Kg8 Rxa1 Kxf7 Ne5+ Ke6 Nxc6', 36, 7, 8, [
    'Mikhail Tal against Vasily Smyslov in the tournament to pick the next challenger. Tal was 22.', 'His queen went far away to eat a pawn. His king has one square, and your knight stands right next to it.', 'Count the squares his king has. With one or zero, look at every gift.',
  ], 'You are White. He goes after your king too.', { say: 'He attacks your queen and threatens your king. What do you play?', options: [
    ['best', 'h5f7', 'Take on f7 with the queen', 'If he takes her at once, your rook takes on d8 and mates on the back row. Everything else costs him a lot.'],
    ['also', 'h5e5', 'Queen to the middle', 'You keep the balance. That is all.'],
    ['risky', 'h5h4', 'Queen steps back', 'He gets the move he needs, and then he is the one attacking.'],
  ] }, ['Queen takes. She cannot be taken for free.', 'King up. Nothing else happens there.', 'Now the knight takes back, with check.', 'And his queen is gone too. Count what is left.'], 'You came out ahead with a won ending.', 'You are Black, and your queen is hit. What do you play?'),

  famous('g-botvinnik', 'The bishop goes where nobody looks, 1938', 'd4 Nf6 c4 e6 Nc3 Bb4 e3 d5 a3 Bxc3+ bxc3 c5 cxd5 exd5 Bd3 O-O Ne2 b6 O-O Ba6 Bxa6 Nxa6 Bb2 Qd7 a4 Rfe8 Qd3 c4 Qc2 Nb8 Rae1 Nc6 Ng3 Na5 f3 Nb3 e4 Qxa4 e5 Nd7 Qf2 g6 f4 f5 exf6 Nxf6 f5 Rxe1 Rxe1 Re8 Re6 Rxe6 fxe6 Kg7 Qf4 Qe8 Qe5 Qe7 Ba3 Qxa3 Nh5+ gxh5 Qg5+ Kf8 Qxf6+ Kg8 e7 Qc1+ Kf2 Qc2+ Kg3 Qd3+ Kh4 Qe4+ Kxh5 Qe2+ Kh4 Qe4+ g4 Qe1+ Kh5', 58, 9, 8, [
    'Mikhail Botvinnik against Jose Raul Capablanca in the Netherlands. One of the most famous gifts ever.', 'Your pawn on e6 is two steps from the end. Only his queen stops it.', 'If one piece does all the work, pull it away. It does not matter what that costs.',
  ], 'You are White. His queen stands in front of your pawn.', { say: 'His queen holds everything together. How do you get her out of the way?', options: ['Give the bishop on a3', 'Trade the queens', 'Push the pawn'], right: 0, ok: 'Give the bishop. The queen has to take it, and then she is on the far side of the board, away from your pawn.' }, [
    'Bishop to the edge. She has to take it.', 'And the knight too. It opens the way to her king.', 'Queen in, with check.', 'Take the knight, with check.', 'Now the pawn. Nobody is left to stop it.',
  ], 'His queen gave checks for a while, and then they ran out.', 'You are Black, and her job is to stop your pawn. How do you get her away?'),

  famous('g-capa', 'The king goes for a walk, 1924', 'd4 e6 Nf3 f5 c4 Nf6 Bg5 Be7 Nc3 O-O e3 b6 Bd3 Bb7 O-O Qe8 Qe2 Ne4 Bxe7 Nxc3 bxc3 Qxe7 a4 Bxf3 Qxf3 Nc6 Rfb1 Rae8 Qh3 Rf6 f4 Na5 Qf3 d6 Re1 Qd7 e4 fxe4 Qxe4 g6 g3 Kf8 Kg2 Rf7 h4 d5 cxd5 exd5 Qxe8+ Qxe8 Rxe8+ Kxe8 h5 Rf6 hxg6 hxg6 Rh1 Kf8 Rh7 Rc6 g4 Nc4 g5 Ne3+ Kf3 Nf5 Bxf5 gxf5 Kg3 Rxc3+ Kh4 Rf3 g6 Rxf4+ Kg5 Re4 Kf6 Kg8 Rg7+ Kh8 Rxc7', 68, 9, 8, [
    'Jose Raul Capablanca against Savielly Tartakower in New York. One of the best known rook endings there is.', 'You have a rook deep in his side and a pawn on g5. Your king is still at home.', 'In a rook ending an active king is worth more than two pawns.',
  ], 'You are White. The knights and bishops just came off.', { say: 'He wants your pawns on c3 and f4. What do you do?', options: ['Guard them both', 'Let him have them, and walk with the king', 'Check him with the rook'], right: 1, ok: 'Walk. The king goes to f6, right next to his king. Then your g-pawn and rook make mate threats all by themselves.' }, ['Step up. He may take with check.', 'Keep walking.', 'Now the pawn runs.', 'Another pawn gone, and you are almost there.', 'King to f6. Look at his king now.'], 'He is two pawns ahead and completely lost.', 'You are Black, and he wants two of your pawns. What do you do?'),

  famous('g-octopus', 'A knight in the middle of his camp, 1985', 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6 Nb5 d6 c4 Nf6 N1c3 a6 Na3 d5 cxd5 exd5 exd5 Nb4 Be2 Bc5 O-O O-O Bf3 Bf5 Bg5 Re8 Qd2 b5 Rad1 Nd3 Nab1 h6 Bh4 b4 Na4 Bd6 Bg3 Rc8 b3 g5', 31, 7, 8, [
    'Anatoly Karpov against Garry Kasparov in Moscow, game 16 for the world title.', 'You are a pawn behind. But there is a square deep in his side that none of his pawns can ever hit.', 'A knight on such a square is worth a rook. Get it there, then guard it and keep it there.',
  ], 'You are Black. Look for the hole in his camp.', { say: 'You are a pawn down. What is your best idea?', options: ['Win the pawn back', 'Knight to d3', 'Trade some pieces'], right: 1, ok: 'Knight to d3. It cuts his army in two. His rooks have no squares, and his knights went to the edge.' }, [
    'In it goes.', 'Ask the bishop to choose.', 'Push the knight to the edge.', 'And take the last good square away.',
  ], 'All of his pieces are out of play. Kasparov won it, and soon he was the champion.', 'You are White, and a pawn down. What is your best idea?'),

  famous('g-carlsen', 'The last move of the match, 2016', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 f3 e5 Nb3 Be7 c4 a5 Be3 a4 Nc1 O-O Nc3 Qa5 Qd2 Na6 Be2 Nc5 O-O Bd7 Rb1 Rfc8 b4 axb3 axb3 Qd8 Nd3 Ne6 Nb4 Bc6 Rfd1 h5 Bf1 h4 Qf2 Nd7 g3 Ra3 Bh3 Rca8 Nc2 R3a6 Nb4 Ra5 Nc2 b6 Rd2 Qc7 Rbd1 Bf8 gxh4 Nf4 Bxf4 exf4 Bxd7 Qxd7 Nb4 Ra3 Nxc6 Qxc6 Nb5 Rxb3 Nd4 Qxc4 Nxb3 Qxb3 Qe2 Be7 Kg2 Qe6 h5 Ra3 Rd3 Ra2 R3d2 Ra3 Rd3 Ra7 Rd5 Rc7 Qd2 Qf6 Rf5 Qh4 Rc1 Ra7 Qxf4 Ra2+ Kh1 Qf2 Rc8+ Kh7 Qh6+ gxh6 Rxf7#', 98, 3, 8, [
    'Magnus Carlsen against Sergey Karjakin in New York. The last fast game for the world title, and the last move of it.', 'He is about to mate you. It is your move, so you have to do it first, and with check every time.', 'When both kings are open, the one with the checks wins. Look at all of them, the silly ones too.',
  ], 'You are White. He threatens mate next to your king.', { say: 'He mates you on the next move. What do you have?', options: ['Another rook check', 'The queen on h6', 'Guard with the rook'], right: 1, ok: 'Queen to h6, with check. King takes and the rook mates on h8. Pawn takes and the other rook mates on f7.' }, [
    'Give the queen. Both ways of taking her lose.', 'And the rook ends it.',
  ], 'Checkmate. He won the title with this move.', 'You are Black, and he mates you next move. What do you have?'),
  famous('g-gold', 'The queen on g3, 1912', 'd4 e6 e4 d5 Nc3 c5 Nf3 Nc6 exd5 exd5 Be2 Nf6 O-O Be7 Bg5 O-O dxc5 Be6 Nd4 Bxc5 Nxe6 fxe6 Bg4 Qd6 Bh3 Rae8 Qd2 Bb4 Bxf6 Rxf6 Rad1 Qc5 Qe2 Bxc3 bxc3 Qxc3 Rxd5 Nd4 Qh5 Ref8 Re5 Rh6 Qg5 Rxh3 Rc5 Qg3', 45, 1, 8, [
    'Levitsky against Frank Marshall. The story goes that people threw gold coins on the board after the last move.', 'Marshall is a piece up, and his queen is attacked. He puts her where three things can take her, and all three lose.', 'When your queen is hit, do not only look for safe squares. Look for a threat bigger than his.',
  ], 'You are Black. He is a piece down and hits your queen with his rook.', { say: 'Your queen is attacked. Where does she go?', options: [
    ['best', 'c3g3', 'Right in front of his king', 'She wants mate on h2. Three things can take her, and each one loses. He gave up here.'],
    ['also', 'c3b2', 'Away, somewhere safe', 'You are a piece up and still winning. But he gets to play on.'],
    ['risky', 'd4e2', 'Check with the knight', 'His king steps aside, and your queen is still attacked. Most of what you won is gone.'],
  ] }, ['Queen to g3. He can take her three ways.'], 'He gave up on the spot. Play all three captures yourself to see why.', 'You are White this time, and your queen is attacked. Where does she go?', [
    ['h2g3', ['d4e2'], 'He takes with the h-pawn. Finish it in one move.', 'Checkmate. That pawn was the door, and it just opened.'],
    ['f2g3', ['d4e2', 'g1h1', 'f8f1'], 'He takes with the f-pawn. Finish it in two.', 'Checkmate. The pawn on f2 was the one covering that line.'],
    ['g5g3', ['d4e2', 'g1h1', 'e2g3', 'h1g1', 'g3f1'], 'He takes with his queen. Win her back, and more.', 'You have the queen back and a rook with it. You come out a whole piece ahead.'],
  ]),
  famous('g-nezh', 'The king that had to walk, 1958', 'd4 Nf6 c4 d6 Nc3 e5 e4 exd4 Qxd4 Nc6 Qd2 g6 b3 Bg7 Bb2 O-O Bd3 Ng4 Nge2 Qh4 Ng3 Nge5 O-O f5 f3 Bh6 Qd1 f4 Nge2 g5 Nd5 g4 g3 fxg3 hxg3 Qh3 f4 Be6 Bc2 Rf7 Kf2 Qh2+ Ke3 Bxd5 cxd5 Nb4 Rh1 Rxf4 Rxh2 Rf3+ Kd4 Bg7 a4 c5+ dxc6 bxc6 Bd3 Nexd3+ Kc4 d5+ exd5 cxd5+ Kb5 Rb8+ Ka5 Nc6+', 47, 19, 8, [
    'Polugaevsky against Rashid Nezhmetdinov. White\'s king is out in the open, and his rook just hit the black queen.', 'Black does not move her. He takes a pawn with a rook, and the king has to walk all the way up the board.', 'A king in the open with no way back is worth more than a queen. But only if all your pieces can reach him.',
  ], 'You are Black. His king stands on e3, in front of all his own pieces.', { say: 'His rook attacks your queen. What do you play?', options: ['Move the queen away', 'Give the queen for the rook', 'Leave her there, and take on f4 with the rook'], right: 2, ok: 'Rook takes f4. Every queen move loses here. This one keeps his king out in the open.' }, [
    'Take the pawn, and let him have the queen.', 'Check. His king has to go up, not back.', 'A quiet move. The bishop looks at him through your knight.', 'Check with a pawn. He has to take.', 'Take back, and close his way out.', 'The knight takes, and the bishop checks from behind it.', 'Pawn check. He goes up again.', 'Take, with check. One more step.', 'The last rook joins.', 'And the knight. He is on your side of the board, and mate is next.',
  ], 'He gave up here. A queen was not enough for a king that far from home.', 'You are White, with the same attack. His rook hits your queen. What do you play?'),
  famous('g-aron', 'Leave the rook, open the line, 2013', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6 e3 Nbd7 Bd3 dxc4 Bxc4 b5 Bd3 Bd6 O-O O-O Qc2 Bb7 a3 Rc8 Ng5 c5 Nxh7 Ng4 f4 cxd4 exd4 Bc5 Be2 Nde5 Bxg4 Bxd4+ Kh1 Nxg4 Nxf8 f5 Ng6 Qf6 h3 Qxg6 Qe2 Qh5 Qd3 Be3', 29, 17, 8, [
    'Aronian against Anand, the world champion. White\'s knight on h7 is about to take a rook.', 'Anand does not save the rook. He puts one piece after the other on lines that end at the white king.', 'Count what is attacking, not what is on the board. His pieces are far away, and yours are all there.',
  ], 'You are Black. His knight is on h7 and hits your rook.', { say: 'Your rook is attacked, and your bishops look at his king. What do you play?', options: [
    ['best', 'd6c5', 'Give the bishop to open the line', 'If the pawn takes, the queen and the knights come in. His center pawn cannot hold.'],
    ['also', 'd7f6', 'Bring the last knight over', 'You stay in the game, but his pieces get time to come home.'],
    ['risky', 'g4h2', 'Knight takes the edge pawn', 'His king just takes it, and nobody follows up. One piece alone is not an attack.'],
  ] }, [
    'Hit the center pawn. The rook can wait.', 'And now the other knight, with an open door behind it.', 'Take the pawn, with check.', 'Knight takes. Let him have the rook.', 'Guard your knight. His own knight is far away from his king.', 'Hit the knight. It is not going anywhere.', 'Take it. He has a rook for a bishop, and it does not help him at all.', 'Queen to the line in front of his king.', 'The bishop closes the last way out.',
  ], 'He gave up. Every line around his king belongs to you, and his rook never moved.', 'You are White, and your rook is attacked. What do you play?'),
  famous('g-fine', 'Seventeen moves, 1963', 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O dxc3 Qb3 Qe7 Nxc3 Nf6 Nd5 Nxd5 exd5 Ne5 Nxe5 Qxe5 Bb2 Qg5 h4 Qxh4 Bxg7 Rg8 Rfe1+ Kd8 Qg3', 26, 7, 8, [
    'Bobby Fischer against Reuben Fine, one of the best players of his time. It is over in 17 moves.', 'Fischer gives pawns for time. Every move of his hits something, and the other king never leaves the middle.', 'When you gave pawns for speed, never play a slow move. Each one has to ask him a question.',
  ], 'You are White. Two pawns down, and all your pieces are ready.', { say: 'His queen has to guard g7. What do you play?', options: [
    ['best', 'h2h4', 'Hit her with a pawn', 'She has to guard g7 and cannot do it from everywhere. If she takes the pawn, she loses the line.'],
    ['also', 'f1e1', 'Check on the open line first', 'His king steps to the side and can never castle. Strong too, but his queen still guards everything.'],
    ['risky', 'b2g7', 'Take on g7 right away', 'She takes your bishop, and the attack is over. Pull her away first.'],
  ] }, ['Pawn at the queen. Take it if you like.', 'She left the line, so now the pawn falls.', 'Check on the open line. His king has to move.', 'Queen to g3. His queen cannot stay and cannot take.'], 'He gave up. Take his queen away in your head and look at f6: that is mate.', 'You are Black, and his queen has to guard g2. What do you play?', [
    ['h4g3', ['g7f6'], 'He gave up here. If he takes your queen instead, you have mate in one.', 'Checkmate. She was the only one watching that square.'],
  ]),

  famous('g-greco', 'The bishop that ate a rook, about 1620', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Nc3 Nxe4 O-O Nxc3 bxc3 Bxc3 Qb3 Bxa1 Bxf7+ Kf8 Bg5 Ne7 Ne5 Bxd4 Bg6 d5 Qf3+ Bf5 Bxf5 Bxe5 Be6+ Bf6 Bxf6 gxf6 Qxf6+ Ke8 Qf7#', 20, 19, 8, [
    'From the notebook of Gioachino Greco, a traveling player from Italy. It is about 400 years old, and people still fall for it.', 'His bishop takes a pawn, then another one, then a rook. In that time all your pieces come out, and his king never castles.', 'Count moves, not only pieces. If one piece of his did all the work, the rest of them are still asleep.',
  ], 'You are White. Watch what his bishop does, and what the rest of his men do.', { say: 'His bishop just took your rook in the corner. What do you play?', options: ['Bishop takes f7, with check', 'Bishop to a3, so he cannot castle', 'Bishop to g5, at his queen'], right: 0, ok: 'Take on f7 first. The check costs him the right to castle, and your queen looks down the same line. After that the other bishop comes with a threat.' }, [
    'Check. He can never castle now.', 'At his queen. Everything comes with a threat.', 'Knight in. It looks at f7 and g6.', 'The bishop steps back and opens the line behind it.', 'Queen over, with check.', 'Take the one that blocked.', 'Open the line again, with check from the queen.', 'Take the next one that blocked.', 'Queen in, right next to him.', 'And there it is.',
  ], 'Checkmate. His queen, both rooks and all his extra pieces watched.', 'You are Black this time. His bishop just took your rook. What do you play?'),

  famous('g-spy', 'The game from the spy movie, 1960', 'e4 e5 f4 exf4 Nf3 d5 exd5 Bd6 Nc3 Ne7 d4 O-O Bd3 Nd7 O-O h6 Ne4 Nxd5 c4 Ne3 Bxe3 fxe3 c5 Be7 Bc2 Re8 Qd3 e2 Nd6 Nf8 Nxf7 exf1=Q+ Rxf1 Bf5 Qxf5 Qd7 Qf4 Bf6 N3e5 Qe7 Bb3 Bxe5 Nxe5+ Kh7 Qe4+', 30, 15, 8, [
    'Boris Spassky against David Bronstein in Leningrad, for the Soviet championship. A James Bond movie used the end of it three years later.', 'His pawn is one step from a new queen and hits your rook. You leave it there and jump at his king.', 'If your threat is bigger than his, you do not have to answer. Count it out first, and be sure.',
  ], 'You are White. He has a pawn on its way, and you do not even look at it.', { say: 'His pawn takes your rook next, with check. What do you play?', options: ['Knight takes f7', 'Knight takes his rook', 'Save your own rook'], right: 0, ok: 'Take on f7. He gets your rook, and you get his king. If you save the rook, he just takes your knight, and you are the one who is lost.' }, [
    'Let him have the rook.', 'Take the new queen. Your last rook joins on the open line.', 'His bishop hit your queen, so she takes it.', 'She steps back and keeps an eye on everything.', 'The second knight comes in.', 'And the bishop, on the long line to his king.', 'Take back, with check. Everybody is there.', 'Check from the middle. He gave up here.',
  ], 'Two moves later it would have been mate, or he loses his queen. You never answered his threat.', 'You are Black, and a pawn is about to take your rook with check. What do you play?'),

  famous('g-block', 'The rook in front of the pawn, 1963', 'e4 g6 d4 Bg7 Nc3 d6 f4 Nf6 Nf3 O-O Bd3 Bg4 h3 Bxf3 Qxf3 Nc6 Be3 e5 dxe5 dxe5 f5 gxf5 Qxf5 Nd4 Qf2 Ne8 O-O Nd6 Qg3 Kh8 Qg4 c6 Qh5 Qe8 Bxd4 exd4 Rf6 Kg8 e5 h6 Ne2', 36, 5, 8, [
    'Bobby Fischer against Pal Benko in New York. Fischer won all eleven games of this championship.', 'You want to push the e-pawn and give mate on h7. But then he pushes his f-pawn two steps, and it is all blocked.', 'When your attack almost works, ask which one move of his stops it. Then take that move away.',
  ], 'You are White. Your queen looks at h7, and only your own pawn stands in the way.', { say: 'You want mate on h7. What do you play first?', options: ['Push the e-pawn now', 'Rook to f6, in front of his pawn', 'Trade the queens'], right: 1, ok: 'The rook to f6. It looks crazy, but now his f-pawn cannot move, and the e-pawn comes next. If you push first, he blocks with the f-pawn and lives.' }, [
    'Rook in front of his pawn. It cannot move any more.', 'Now push. Mate on h7 is coming.', 'And the knight steps out of the way. He cannot stop everything, and he gave up.',
  ], 'If his knight moves, your queen gets in. If he takes the rook, it is mate too. Look at both.', 'You are Black this time, and you want mate on h2. What do you play first?', [
    ['d6b5', ['h5f5', 'h6h5', 'f5h7'], 'His knight ran away. Finish it.', 'Checkmate. The knight was the only one looking at f5.'],
    ['g7f6', ['h5h6', 'd6e4', 'd3e4', 'e8e5', 'h6h7'], 'He took the rook. Finish it.', 'Checkmate. He took the rook and lost the guard of his king.'],
  ]),

  famous('g-four', 'He gives all four small pieces, about 1929', 'd4 f5 c4 Nf6 Nc3 e6 Nf3 d5 e3 c6 Bd3 Bd6 O-O O-O Ne2 Nbd7 Ng5 Bxh2+ Kh1 Ng4 f4 Qe8 g3 Qh5 Kg2 Bg1 Nxg1 Qh2+ Kf3 e5 dxe5 Ndxe5+ fxe5 Nxe5+ Kf4 Ng6+ Kf3 f4 exf4 Bg4+ Kxg4 Ne5+ fxe5 h5#', 25, 19, 8, [
    'Miguel Najdorf as a young man in Warsaw. Nobody is sure of the year. It is called the Polish Immortal.', 'White moves the same knight again and leaves the pawn next to his king. That opens the edge line, and your queen comes in.', 'Each gift pulls his king one step further out. If one of them does not come with a threat, the attack is over.',
  ], 'You are Black. His king steps up and hits your bishop.', { say: 'His king attacks your bishop on h2. What do you do?', options: [
    ['best', 'h2g1', 'Bishop into the corner', 'Nobody expects it. Your queen gets to h2 with check, and whoever takes the bishop only helps you.'],
    ['also', 'e6e5', 'Open the middle', 'It brings your other bishop in. Good, but he gets time to breathe.'],
    ['risky', 'g4e3', 'Take the pawn with check', 'His bishop takes the knight, and you gave a piece for one pawn.'],
  ] }, [
    'The first gift. Now the edge line is open.', 'Queen in, with check. He has to come out.', 'Open the middle for the other pieces.', 'The second gift, with check.', 'The next knight, with check again.', 'Back to g6 with check, so he cannot stay.', 'A small pawn. It takes his last way back.', 'The third gift. He has to take it.', 'And the fourth. Every one of them came with check.', 'The edge pawn ends it.',
  ], 'Checkmate with a pawn. Both knights and both bishops are gone, and you needed none of them.', 'You are White this time, and he attacks your bishop. What do you do?'),
];
export const GAMES = [{ name: 'Famous games', about: 'Guess the move that made them famous, then play the finish with your own hands.', open: true, lessons: LIST.map((l) => ({ ...l, fen: l.big })) }];
