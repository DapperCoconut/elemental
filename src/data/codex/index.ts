import { ElementCodex } from '../AbilityCodex';
import fire from './fire';
import water from './water';
import life from './life';
import air from './air';
import earth from './earth';
import ice from './ice';
import shadow from './shadow';
import oil from './oil';
import growth from './growth';
import crystal from './crystal';
import soul from './soul';
import hunt from './hunt';
import sand from './sand';
import gravity from './gravity';
import creation from './creation';
import electricity from './electricity';
import slime from './slime';
import light from './light';
import magnet from './magnet';
import metal from './metal';
import plasma from './plasma';
import gunpowder from './gunpowder';
import magic from './magic';
import dream from './dream';
import psychic from './psychic';
import radiation from './radiation';
import magma from './magma';
import wax from './wax';
import clay from './clay';
import dune from './dune';
import fortune from './fortune';
import cloth from './cloth';
import marrow from './marrow';
import tempest from './tempest';
import myth from './myth';
import justice from './justice';
import gluttony from './gluttony';
import pressure from './pressure';
import ink from './ink';
import astra from './astra';
import memory from './memory';
import string from './string';
import snow from './snow';
import space from './space';
import joviality from './joviality';
import leather from './leather';
import romance from './romance';
import stone from './stone';
import friction from './friction';
import goo from './goo';
import mute from './mute';
import flint from './flint';
import laser from './laser';
import steel from './steel';
import authority from './authority';
import gas from './gas';
import lead from './lead';
import debt from './debt';
import amber from './amber';
import nature from './nature';
import arcana from './arcana';
import obsidian from './obsidian';
import spore from './spore';
import voidCodex from './void';
import corrosion from './corrosion';
import eclipse from './eclipse';
import copper from './copper';
import glass from './glass';
import atom from './atom';
import mirror from './mirror';
import code from './code';
import signal from './signal';
import mercury from './mercury';
import economy from './economy';
import sugar from './sugar';
import adrenaline from './adrenaline';
import forsake from './forsake';
import alkaline from './alkaline';
import harvest from './harvest';
import immortality from './immortality';
import alcohol from './alcohol';
import miracle from './miracle';
import quantum from './quantum';
import illusion from './illusion';
import passion from './passion';
import ruin from './ruin';
import chalk from './chalk';
import bind from './bind';
import depths from './depths';
import gum from './gum';
import paper from './paper';
import death from './death';
import echo from './echo';
import subterfuge from './subterfuge';
import rubber from './rubber';
import fate from './fate';
import sound from './sound';
import technology from './technology';
import conquest from './conquest';
import silence from './silence';

/**
 * Every element whose abilities have been written up for the info screen.
 *
 * Add an element by writing `./<elementId>.ts` and adding one line here. Order is irrelevant —
 * the screen reads this by key. Anything absent renders a "not yet documented" card rather
 * than an empty pane, so a gap is visible in-game and `node .check-codex.mjs` will list it.
 */
export const CODEX: Record<string, ElementCodex> = {
  fire,
  water,
  life,
  air,
  earth,
  ice,
  shadow,
  oil,
  growth,
  crystal,
  soul,
  hunt,
  sand,
  gravity,
  creation,
  electricity,
  slime,
  light,
  magnet,
  metal,
  plasma,
  gunpowder,
  magic,
  dream,
  psychic,
  radiation,
  magma,
  wax,
  clay,
  dune,
  fortune,
  cloth,
  marrow,
  tempest,
  myth,
  justice,
  gluttony,
  pressure,
  ink,
  astra,
  memory,
  string,
  snow,
  space,
  joviality,
  leather,
  romance,
  stone,
  friction,
  goo,
  mute,
  flint,
  laser,
  steel,
  authority,
  gas,
  lead,
  debt,
  amber,
  nature,
  arcana,
  obsidian,
  spore,
  void: voidCodex,
  corrosion,
  eclipse,
  copper,
  glass,
  atom,
  mirror,
  code,
  signal,
  mercury,
  economy,
  sugar,
  adrenaline,
  forsake,
  alkaline,
  harvest,
  immortality,
  alcohol,
  miracle,
  quantum,
  illusion,
  passion,
  ruin,
  chalk,
  bind,
  depths,
  gum,
  paper,
  death,
  echo,
  subterfuge,
  rubber,
  fate,
  sound,
  technology,
  conquest,
  silence,
};
