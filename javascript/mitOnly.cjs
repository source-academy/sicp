// The part of a Scheme program that only MIT/GNU Scheme can run. The concurrent
// language of scm-slang has what it defines, so it is left out there.
const MIT_ONLY = /^; BEGIN MIT Scheme only[^]*?^; END MIT Scheme only/m;

module.exports = { MIT_ONLY };
