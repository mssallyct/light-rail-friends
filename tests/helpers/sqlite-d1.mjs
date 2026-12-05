import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
export function createDatabase(filename=':memory:'){
 const sqlite=new DatabaseSync(filename);
 sqlite.exec('PRAGMA foreign_keys=ON');
 const exists=sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='members'").get();
 if(!exists)sqlite.exec(readFileSync(new URL('../../drizzle/0000_member_progress.sql',import.meta.url),'utf8'));
 const DB={prepare(sql){return {bind(...args){return {sql,args,_execute(){const stmt=sqlite.prepare(sql);if(stmt.columns().length)return {results:stmt.all(...args),meta:{changes:0},success:true};const result=stmt.run(...args);return {results:[],meta:{changes:Number(result.changes)},success:true};},async run(){return this._execute();},async all(){return this._execute();},async first(){return this._execute().results[0]||null;}};}};},async batch(statements){sqlite.exec('BEGIN IMMEDIATE');try{const results=statements.map(s=>s._execute());sqlite.exec('COMMIT');return results;}catch(error){sqlite.exec('ROLLBACK');throw error;}},close(){sqlite.close();}};
 return DB;
}
