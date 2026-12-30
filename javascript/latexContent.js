import { getEdition } from "./editions.js";

const edition = getEdition();

// Base name of the edition's index file (sicpjs / sicpy), matching the root
// .tex written by commands/utils.ts and the makeindex call in scripts/latexmkrc.
const outputBaseName = edition.outputBaseName;

// Name of the lstlisting language and the listing environments/styles
// (JavaScript* / Python*). The non-Scheme language's display name.
const languageName = edition.language.languageName;
// The Scheme edition is the original book, not an adaptation of it
const isScheme = edition.language.key === "scm";
const editionName = isScheme ? "Second" : languageName;

// listings syntax-highlighting definition for the edition's language. Kept
// edition-specific (different keywords / comment markers) but byte-identical
// for SICP JS.
const lstLanguageDefinition =
  languageName === "JavaScript"
    ? `\\lstdefinelanguage{JavaScript}{
  keywords={function,if,else,return,const,let,break,for,while,true,false,var,null}, %% removing continue for now
  %% keywords={const, let, break, case, catch, continue, debugger, default, delete, do, else, finally, for, function, if, in, instanceof, return, switch, this, throw, try, typeof, var, void, while, with},
  morecomment=[l]{//},
  morecomment=[s]{/*}{*/},
  morestring=[b]\`,
  morestring=[b]',
  morestring=[b]",
  columns=fullflexible,
  sensitive=true
}`
    : languageName === "Python"
      ? `\\lstdefinelanguage{Python}{
  keywords={def,lambda,return,if,elif,else,for,while,in,is,not,and,or,break,continue,pass,class,import,from,as,with,yield,global,nonlocal,del,raise,try,except,finally,assert,async,await,None,True,False},
  morecomment=[l]{\\#},
  morestring=[b]',
  morestring=[b]",
  columns=fullflexible,
  sensitive=true
}`
      : `\\lstdefinelanguage{Scheme}{
  morekeywords={define,lambda,let,let*,letrec,cond,case,if,else,and,or,not,begin,do,delay,set!,quote,quasiquote,unquote,define-syntax,let-syntax,letrec-syntax,syntax-rules},
  morecomment=[l]{;},
  morestring=[b]",
  columns=fullflexible,
  sensitive=true
}`;

export const preamble = `\\documentclass[nocrop,7x10]{../mitpress/mit}
% use: option nocrop to remove cropmarks
% also remember: hyperref in mitpress/mit.cls: switch to black/black/black (line 1851)
%
% for index proofreading: edit parseXmlLatex.js
% change: const indexAnnotations = true;

% Index: by default the freshly generated ${outputBaseName}.ind (built by
% latexmk's makeindex) is used. Hand-pagination of the index is a manual step
% performed only just before sending the JS PDF to MIT Press; see GitHub
% issue #1236. To use a hand-edited index, put hand-paginated.ind in the
% edition's latex_pdf*/ folder and uncomment the next line:
% \\UseHandEditedIndex{}

\\synctex=1

\\newboolean{show-links}
\\setboolean{show-links}{false}

\\newenvironment{Quote}
               {\\list{}{\\rightmargin\\leftmargin}%
                \\item[]\\hspace*{-1ex}}
               {\\endlist}

\\hyphenation{ECMA-Script where-by produc-ing con-clu-sion in-for-ma-tion sec-tion fig-ure be-gin-ning exe-cu-tion}

\\usepackage{etoolbox}
\\makeatletter
\\pretocmd{\\@schapter}{\\setcounter{footnote}{0}}{}{}
\\pretocmd{\\@chapter}{\\setcounter{footnote}{0}}{}{}
\\renewcommand{\\@pnumwidth}{2.5em}
\\makeatother

\\usepackage[
  justification=RaggedRight, % Change to 'justified' once hyphenation is checked
  singlelinecheck=off,
  labelfont={small,bf},
  textfont=small,
  skip=1pc,
  labelsep=quad
  ]{caption}

\\raggedbottom
${
  // Inline Python names cannot be hyphenated, so paragraphs need room to stretch
  edition.language.key === "py" ? "\\emergencystretch=3em\n" : ""
}
%%% NOTE: all the vertical heights of the document is controlled here
\\setlength\\headsep{1pc}
\\setlength\\headheight{1pc}
\\setlength\\textheight{50pc}

\\usepackage[T1]{fontenc}
\\usepackage{textcomp}
\\usepackage[utf8]{inputenc}
\\usepackage{mathptmx}
%% \\usepackage[bf,big,raggedright,nobottomtitles]{titlesec}
\\usepackage[american]{babel}
\\usepackage[multidot]{grffile}

\\ifxetex
\\setmonofont[Ligatures=TeX]{Latin Modern Mono}
\\else
\\ifdefined\\DeclareUnicodeCharacter
  \\DeclareUnicodeCharacter{1F00}{-}
  \\DeclareUnicodeCharacter{1F00}{\\alpha}
\\fi
\\usepackage[activate={true,nocompatibility},final,tracking=true,kerning=true,spacing=false,factor=1100,stretch=10,shrink=10]{microtype}
\\fi

\\usepackage{adjustbox}
\\usepackage[fleqn]{amsmath}
\\usepackage{needspace}
\\usepackage{amssymb}
\\usepackage{cprotect}
\\usepackage{csquotes}
\\usepackage[shortlabels]{enumitem}
\\setlist{itemsep=0.5ex}
\\setlist[itemize,1]{label={\\textbullet},left=1pt .. 10pt}
%% \\setlist[itemize,1]{label={\\textbullet},left=7pt .. \\parindent}
\\setlist[enumerate,1]{left=0pt .. \\parindent}
\\usepackage{emptypage}
\\usepackage{float}
\\renewcommand{\\topfraction}{0.9}
\\usepackage{caption}
\\DeclareCaptionLabelSeparator{goldilocks}{\\hspace{7pt}}
\\captionsetup{labelsep=goldilocks}
\\usepackage{imakeidx}
\\usepackage{subcaption}
\\usepackage{underscore}
\\usepackage{datetime2}

\\def\\normalcodesize{\\fontsize{9.8}{11pt}\\selectfont}
\\def\\exercisecodesize{\\fontsize{9}{11pt}\\selectfont}
\\def\\figurecodesize{\\fontsize{8.7}{10pt}\\selectfont}
\\def\\footnotecodesize{\\fontsize{8}{9pt}\\selectfont}

%% NOTE! the following are redefined (and changed back again) below
\\def\\INLINECODESIZE{\\fontsize{10.6pt}{13pt}\\selectfont}
\\def\\inlinecodesize{\\protect\\INLINECODESIZE}
\\def\\inlineexercisecodesize{\\fontsize{9.5pt}{12pt}\\selectfont}
\\def\\inlinefootnotecodesize{\\fontsize{9pt}{11pt}\\selectfont}

\\def\\normaloutputcodesize{\\fontsize{9.8}{11pt}\\selectfont}
\\def\\exerciseoutputcodesize{\\fontsize{9}{10pt}\\selectfont}
\\def\\figureoutputcodesize{\\fontsize{8.7}{10pt}\\selectfont}
\\def\\footnoteoutputcodesize{\\fontsize{8}{9pt}\\selectfont}

\\newcommand{\\strutdepth}{\\dp\\strutbox}
\\newcommand{\\marginalstar}{\\strut\\vadjust{\\kern-\\strutdepth\\specialstar}}
\\newcommand{\\specialstar}{\\vtop to \\strutdepth{
            \\baselineskip\\strutdepth
            \\vss\\llap{\\textcolor{red}{*}\\quad\\quad}\\null}}

\\newenvironment{Parsing}{%
  \\par%
  \\vspace{1.2em}%
  \\noindent%
  \\begin{minipage}{1.0\\linewidth}\\vspace*{-0.85\\baselineskip}\\normalcodesize\\noindent\\begin{math}\\begin{array}{@{}rcl}}{%
                                                         \\end{array}\\end{math}%
                                                       \\end{minipage}%
                                                       \\par%
                                                       \\vspace{0.0em}%
                                                       \\noindent}
\\newenvironment{ParsingNoPostPadding}{%
  \\par%
  \\vspace{1.2em}%
  \\noindent%
  \\begin{minipage}{1.0\\linewidth}\\vspace*{-0.85\\baselineskip}\\normalcodesize\\noindent\\begin{math}\\begin{array}{@{}rcl}}{%
                                                         \\end{array}\\end{math}%
                                                       \\end{minipage}
                                                       \\par%
                                                       \\vspace{-1.8em}%
                                                      \\noindent}

\\newsavebox{\\UnbreakableBox}

\\newcommand{\\PSIZ}{\\textcolor{red}{~\\the\\baselineskip~}}

\\usepackage{setspace}
% \\onehalfspacing

\\setlength{\\parskip}{0pt}
\\setlength{\\parindent}{15pt}%
\\setlength{\\mathindent}{2\\parindent}

\\setcounter{secnumdepth}{4}

\\usepackage{fancyhdr}
\\pagestyle{fancy}
\\floatpagestyle{fancy}

\\renewcommand{\\headrulewidth}{0.4pt}
\\fancyhead[LE,RO]{\\small\\it\\thepage}

\\renewcommand{\\footrulewidth}{0pt}
\\fancyfoot{}

\\renewcommand{\\chaptermark}[1]{\\markboth{Chapter\\,\\thechapter\\quad{}#1}{}}
\\renewcommand{\\sectionmark}[1]{\\markright{\\thesection\\quad{}#1}}
\\renewcommand{\\subsectionmark}[1]{\\markright{\\thesubsection\\quad{}#1}}
\\renewcommand{\\subsubsectionmark}[1]{\\markright{\\thesubsubsection\\quad{}#1}}

\\fancypagestyle{TOC}{
  \\renewcommand{\\headrulewidth}{0.4pt}
  \\fancyhead[LE,RO]{\\small\\usefont{T1}{ptm}{m}{it}\\thepage}
  \\fancyhead[RE]{\\small\\usefont{T1}{ptm}{m}{it} Contents}
  \\fancyhead[LO]{\\small\\usefont{T1}{ptm}{m}{it} Contents}
}

\\fancypagestyle{chapter-open}{
  \\renewcommand{\\headrulewidth}{0pt}
  \\fancyhead{}
}

\\fancypagestyle{Foreword}{
  \\renewcommand{\\headrulewidth}{0.4pt}
  \\fancyhead[LE,RO]{\\small\\usefont{T1}{ptm}{m}{it}\\thepage}
  \\fancyhead[RE]{\\small\\usefont{T1}{ptm}{m}{it} Foreword}
  \\fancyhead[LO]{\\small\\usefont{T1}{ptm}{m}{it} Foreword}
}

\\fancypagestyle{Foreword1984}{
  \\renewcommand{\\headrulewidth}{0.4pt}
  \\fancyhead[LE,RO]{\\small\\usefont{T1}{ptm}{m}{it}\\thepage}
  \\fancyhead[RE]{\\small\\usefont{T1}{ptm}{m}{it} Foreword to SICP, 1984}
  \\fancyhead[LO]{\\small\\usefont{T1}{ptm}{m}{it} Foreword to SICP, 1984}
}

\\fancypagestyle{Preface}{
  \\renewcommand{\\headrulewidth}{0.4pt}
  \\fancyhead[LE,RO]{\\small\\usefont{T1}{ptm}{m}{it}\\thepage}
  \\fancyhead[RE]{\\small\\usefont{T1}{ptm}{m}{it} Preface}
  \\fancyhead[LO]{\\small\\usefont{T1}{ptm}{m}{it} Preface}
}

\\fancypagestyle{Preface1996}{
  \\renewcommand{\\headrulewidth}{0.4pt}
  \\fancyhead[LE,RO]{\\small\\usefont{T1}{ptm}{m}{it}\\thepage}
  \\fancyhead[RE]{\\small\\usefont{T1}{ptm}{m}{it} Prefaces to SICP, 1996 \\& 1984}
  \\fancyhead[LO]{\\small\\usefont{T1}{ptm}{m}{it} Prefaces to SICP, 1996 \\& 1984}
}

\\fancypagestyle{Preface1984}{
  \\renewcommand{\\headrulewidth}{0.4pt}
  \\fancyhead[LE,RO]{\\small\\usefont{T1}{ptm}{m}{it}\\thepage}
  \\fancyhead[RE]{\\small\\usefont{T1}{ptm}{m}{it} Preface to SICP, 1996 \\& 1984}
  \\fancyhead[LO]{\\small\\usefont{T1}{ptm}{m}{it} Preface to SICP, 1996 \\& 1984}
}

\\fancypagestyle{Acknowledgements}{
  \\renewcommand{\\headrulewidth}{0.4pt}
  \\fancyhead[LE,RO]{\\small\\usefont{T1}{ptm}{m}{it}\\thepage}
  \\fancyhead[RE]{\\small\\usefont{T1}{ptm}{m}{it} Acknowledgements}
  \\fancyhead[LO]{\\small\\usefont{T1}{ptm}{m}{it} Acknowledgements}
}

\\fancypagestyle{Main}{
  \\renewcommand{\\headrulewidth}{0.4pt}
  \\fancyhead[LE,RO]{\\small\\usefont{T1}{ptm}{m}{it}\\thepage}
  \\fancyhead[RE]{\\small\\usefont{T1}{ptm}{m}{it}\\nouppercase{\\leftmark}}
  \\fancyhead[LO]{\\small\\usefont{T1}{ptm}{m}{it}\\nouppercase{\\rightmark}}
}

\\usepackage{graphicx}
\\graphicspath{{../static/}}

\\newcounter{ExerciseDisplayNumber}[chapter]
\\newcommand{\\theExercise}{\\thechapter.\\arabic{ExerciseDisplayNumber}}
\\renewcommand{\\theExerciseDisplayNumber}{\\thechapter.\\arabic{ExerciseDisplayNumber}}

\\newenvironment{Exercise}{%
  \\def\\inlinecodesize{\\protect\\inlineexercisecodesize}%
  \\refstepcounter{ExerciseDisplayNumber}%\\needspace{\\baselineskip}%
  \\subsubsection*{Exercise~\\theExercise}%
  \\addcontentsline{loe}{exercise}{\\protect{\\textbf{\\thechapter.\\arabic{ExerciseDisplayNumber}}}}%
  \\begingroup\\small
  }{
  \\par\\endgroup
}

\\newcommand{\\listexercisename}{List of Exercises}
\\newcommand{\\LOE}{\\addtocontents{loe}{\\end{multicols}\\begin{multicols}{5}}}

\\makeatletter
\\def\\renewcounter#1{%
\\@ifundefined{c@#1}
{\\@latex@error{counter #1 undefined}\\@ehc}%
\\relax
\\let\\@ifdefinable\\@rc@ifdefinable
\\@ifnextchar[{\\@newctr{#1}}{}}
\\def\\ext@exercise{loe}
\\newcommand{\\ExerciseLevelInToc}[1]{\\def\\toc@exercise{#1}}
\\ExerciseLevelInToc{exercise}
\\newcommand{\\ListOfExerciseInToc}{\\def\\ext@exercise{toc}\\ExerciseLevelInToc{paragraph}}
\\newcommand\\listofexercises{%
\\@mkboth{\\MakeUppercase\\listexercisename}%
{\\MakeUppercase\\listexercisename}%
\\addtolength{\\columnsep}{4mm}
\\begin{multicols}{5}
  \\@starttoc{\\ext@exercise}%
\\end{multicols}
}
\\makeatother


%%%% \\usepackage[answerdelayed]{exercise}
%%%% \\newcounter{ExerciseDisplayNumber}[chapter]
%%%% \\renewcommand{\\theExercise}{\\thechapter.\\arabic{ExerciseDisplayNumber}}
%%%% %\\addtolength{\\ExerciseSkipBefore}{1em}
%%%% \\addtolength{\\Exelabelsep}{12pt}
%%%% \\renewcommand{\\ExerciseHeader}{\\smallskip\\par\\needspace{2\\baselineskip}\\centerline{\\fontsize{8.5}{13}\\usefont{T1}{phv}{b}{n}{\\ExerciseName~\\ExerciseHeaderNB\\ExerciseHeaderTitle \\ExerciseHeaderOrigin}\\smallskip}}

\\usepackage{listings}
\\expandafter\\patchcmd\\csname \\string\\lstinline\\endcsname{%
  \\leavevmode
  \\bgroup
}{%
  \\leavevmode
  \\ifmmode\\hbox\\fi
  \\bgroup
}{}{%
  \\typeout{Patching of \\string\\lstinline\\space failed!}%
}

\\newcommand{\\JS}{\\lstinline[mathescape=false,basicstyle=\\usefont{T1}{lmtt}{m}{n}\\protect\\inlinecodesize,keywordstyle=\\usefont{T1}{lmtt}{b}{n}\\protect\\inlinecodesize]}
\\newcommand{\\JSMathEscape}{\\lstinline[mathescape=true,basicstyle=\\usefont{T1}{lmtt}{m}{n}\\protect\\inlinecodesize,keywordstyle=\\usefont{T1}{lmtt}{b}{n}\\protect\\inlinecodesize]}
\\newcommand{\\JSBreak}{\\lstinline[mathescape=true,literate={@}{}{0\\discretionary{}{}{}},basicstyle=\\usefont{T1}{lmtt}{m}{n}\\protect\\inlinecodesize,keywordstyle=\\usefont{T1}{lmtt}{b}{n}\\protect\\inlinecodesize]}
\\newcommand{\\JSBreakNoEscape}{\\lstinline[mathescape=false,literate={@}{}{0\\discretionary{}{}{}},basicstyle=\\usefont{T1}{lmtt}{m}{n}\\protect\\inlinecodesize,keywordstyle=\\usefont{T1}{lmtt}{b}{n}\\protect\\inlinecodesize]}


${lstLanguageDefinition}

%% \\newcommand{\\PreBoxCmd}{\\par\\vspace{4pt plus 2pt minus 2pt}\\noindent}
%% \\newcommand{\\PostBoxCmd}{\\par\\vspace{6pt plus 2pt minus 2pt}\\noindent}
%% \\newcommand{\\MidBoxCmd}{\\par\\noindent}

%% \\newcommand{\\PreBoxCmd}{\\par\\vspace{6pt}\\noindent}
%% \\newcommand{\\PostBoxCmd}{\\par\\vspace{9pt}\\noindent}
%% \\newcommand{\\MidBoxCmd}{\\nopagebreak\\par\\noindent}
%%\\newcommand{\\Usebox}{\\usebox{\\UnbreakableBox}}

%%%% \\newcommand{\\PreBoxCmd}{{\\vskip 0.6em}\\noindent}
%%%% \\newcommand{\\PostBoxCmd}{{\\vskip 0.8em}\\noindent}
%%%% \\newcommand{\\PromptInputSpace}{\\par\\noindent}
%%%% % \\newcommand{\\PromptInputSpace}{\\nopagebreak{\\vskip -0.15em}\\noindent}
%%%% \\newcommand{\\InputOutputSpace}{\\nopagebreak{\\vskip 0.8em}\\noindent}
%%%% \\newcommand{\\InputOutputNoSpace}{\\nopagebreak{\\vskip 0.0em}\\noindent}
%%%% \\newcommand{\\MidBoxCmd}{\\nopagebreak{\\vskip 0pt}\\noindent}
%%%% 
%%%% \\newcommand{\\Usebox}[1]{\\raisebox{1ex}[\\height]{\\usebox{\\UnbreakableBox}}}
%%%% %% \\newcommand{\\Usebox}[1]{\\raisebox{0.5ex}[\\height]{\\fbox{\\usebox{#1}}}} %% UNCOMMENT TO SEE BOXES AROUND ALL SNIPPETS

\\newcommand{\\PreBoxCmd}{{\\vskip 0.8em}\\noindent}
\\newcommand{\\PostBoxCmd}{{\\vskip 0.6em}\\noindent}
\\newcommand{\\PreBoxCmdFn}{\\nopagebreak{\\vskip 0.4em}\\noindent}
\\newcommand{\\PostBoxCmdFn}{\\nopagebreak{\\vskip 0.2em}\\noindent}
\\newcommand{\\PromptInputSpace}{\\nopagebreak\\par\\noindent}
\\newcommand{\\InputOutputSpace}{\\nopagebreak{\\vskip 0.8em}\\noindent}
\\newcommand{\\InputOutputNoSpace}{\\nopagebreak{\\vskip 0.0em}\\noindent}
\\newcommand{\\MidBoxCmd}{\\nopagebreak{\\vskip 0pt}\\noindent}

\\newcommand{\\Usebox}[1]{{\\raisebox{0.75ex}[\\height][\\dimexpr\\depth-0.55ex\\relax]{\\usebox{\\UnbreakableBox}}}} 

\\setlength{\\fboxsep}{0pt}
\\setlength{\\fboxrule}{0.1pt}

\\newenvironment{ABSOLUTELYNOPAGEBREAK}
  {\\par\\nobreak\\vfil\\penalty0\\vfilneg
   \\vtop\\bgroup}
  {\\par\\xdef\\tpd{\\the\\prevdepth}\\egroup
   \\prevdepth=\\tpd}

\\newcommand{\\ShortPage}[1]{\\enlargethispage{-#1\\baselineskip}}
\\newcommand{\\LongPage}[1]{\\enlargethispage{#1\\baselineskip}}
\\newcommand{\\DoBreakPage}{\\columnbreak}
\\newcommand{\\DontBreakPage}{\\nopagebreak}

\\lstset{
   language=${languageName},
   basicstyle=\\usefont{T1}{lmtt}{m}{n},
   keywordstyle=\\usefont{T1}{lmtt}{b}{n},
   commentstyle=\\usefont{T1}{ptm}{m}{it},
   showstringspaces=false,
   showspaces=false,
   escapechar=^,
   upquote=true
}

\\makeatletter
\\lst@CCPutMacro
    \\lst@ProcessOther {"2D}{\\lst@ttfamily{-{}}{-}}
    \\@empty\\z@\\@empty
\\makeatother

\\newcommand{\\OptionalPar}[2][]{\\ensuremath{\\text{\\textrm{\\sl #2}}_{#1}}}
% mhyphen{} in math mode creates hyphen character (META in parseXmlLatex.js)
\\mathchardef\\mhyphen="2D 

%% \\usepackage[svgnames]{xcolor} %% This line moved into times.cls
\\definecolor{LeftBarClickable}{RGB}{187, 187, 187}

\\lstdefinestyle{${languageName}Latex}{
   language=${languageName},
   basicstyle=\\normalcodesize\\usefont{T1}{lmtt}{m}{n},
   keywordstyle=\\usefont{T1}{lmtt}{b}{n},
   commentstyle=\\usefont{T1}{ptm}{m}{it},
   showstringspaces=false,
   showspaces=false,
   keepspaces=true,
   fontadjust=true,
   basewidth=0.55em,
   mathescape=true,
   framerule=0.5ex,
   framesep=1em,
   rulecolor=\\color{LeftBarClickable},
   escapechar=^
}
\\lstnewenvironment{${languageName}Latex}{\\lstset{style=${languageName}Latex}}{}

\\lstdefinestyle{${languageName}LatexSmall}{
   language=${languageName},
   basicstyle=\\exercisecodesize\\usefont{T1}{lmtt}{m}{n},
   keywordstyle=\\usefont{T1}{lmtt}{b}{n},
   commentstyle=\\usefont{T1}{ptm}{m}{it},
   showstringspaces=false,
   showspaces=false,
   keepspaces=true,
   fontadjust=true,
   basewidth=0.55em,
   mathescape=true,
   framerule=0.5ex,
   framesep=1em,
   rulecolor=\\color{LeftBarClickable},
   resetmargins=true,
   escapechar=^
}
\\lstnewenvironment{${languageName}LatexSmall}{\\lstset{style=${languageName}LatexSmall}}{}

\\lstdefinestyle{${languageName}LatexFootnote}{
   language=${languageName},
   basicstyle=\\footnotecodesize\\usefont{T1}{lmtt}{m}{n},
   keywordstyle=\\usefont{T1}{lmtt}{b}{n},
   commentstyle=\\usefont{T1}{ptm}{m}{it},
   showstringspaces=false,
   showspaces=false,
   keepspaces=true,
   fontadjust=true,
   basewidth=0.55em,
   mathescape=true,
   framerule=0.5ex,
   framesep=1em,
   rulecolor=\\color{LeftBarClickable},
   escapechar=^
}
\\lstnewenvironment{${languageName}LatexFootnote}{\\lstset{style=${languageName}LatexFootnote}}{}

\\lstdefinestyle{${languageName}}{
   language=${languageName},
   basicstyle=\\normalcodesize\\usefont{T1}{lmtt}{m}{n},
   keywordstyle=\\usefont{T1}{lmtt}{b}{n},
   commentstyle=\\usefont{T1}{ptm}{m}{it},
   showstringspaces=false,
   showspaces=false,
   keepspaces=true,
   fontadjust=true,
   basewidth=0.55em,
   mathescape=false,
   framerule=0.5ex,
   framesep=1em,
   rulecolor=\\color{LeftBarClickable},
   escapechar=^
}
\\lstnewenvironment{${languageName}}{\\lstset{style=${languageName}}}{}
\\lstnewenvironment{${languageName}Clickable}{\\lstset{style=${languageName},escapeinside={/*!}{!*/}}}{}

\\lstdefinestyle{${languageName}Small}{
   language=${languageName},
   basicstyle=\\exercisecodesize\\usefont{T1}{lmtt}{m}{n},
   keywordstyle=\\usefont{T1}{lmtt}{b}{n},
   commentstyle=\\usefont{T1}{ptm}{m}{it},
   showstringspaces=false,
   showspaces=false,
   keepspaces=true,
   fontadjust=true,
   basewidth=0.55em,
   mathescape=false,
   framerule=0.5ex,
   framesep=1em,
   rulecolor=\\color{LeftBarClickable},
   resetmargins=true,
   escapechar=^
}
\\lstnewenvironment{${languageName}Small}{\\lstset{style=${languageName}Small}}{}
\\lstnewenvironment{${languageName}ClickableSmall}{\\lstset{style=${languageName}Small,escapeinside={/*!}{!*/}}}{}

\\lstdefinestyle{${languageName}Footnote}{
   language=${languageName},
   basicstyle=\\footnotecodesize\\usefont{T1}{lmtt}{m}{n},
   keywordstyle=\\usefont{T1}{lmtt}{b}{n},
   commentstyle=\\usefont{T1}{ptm}{m}{it},
   showstringspaces=false,
   showspaces=false,
   keepspaces=true,
   fontadjust=true,
   basewidth=0.55em,
   mathescape=false,
   framerule=0.5ex,
   framesep=1em,
   rulecolor=\\color{LeftBarClickable},
   escapechar=^
}
\\lstnewenvironment{${languageName}Footnote}{\\lstset{style=${languageName}Footnote}}{}
\\lstnewenvironment{${languageName}ClickableFootnote}{\\lstset{style=${languageName}Footnote,escapeinside={/*!}{!*/}}}{}

\\lstdefinestyle{${languageName}Output}{
   language=${languageName},
   basicstyle=\\normaloutputcodesize\\usefont{T1}{lmtt}{m}{sl},
%   keywordstyle=\\fontsize{11}{12}\\usefont{T1}{lmtt}{b}{sl},
   showstringspaces=false,
   showspaces=false,
   keepspaces=true,
   columns=fullflexible,
   fontadjust=true,
   basewidth=0.55em,
   mathescape=false,
   framerule=0.5ex,
   framesep=1em,
   deletekeywords={null},
   rulecolor=\\color{LeftBarClickable},
   escapechar=^
}
\\lstdefinestyle{${languageName}OutputLatex}{
   language=${languageName},
   basicstyle=\\normaloutputcodesize\\usefont{T1}{lmtt}{m}{sl},
%   keywordstyle=\\fontsize{11}{12}\\usefont{T1}{lmtt}{b}{sl},
   showstringspaces=false,
   showspaces=false,
   keepspaces=true,
   columns=fullflexible,
   fontadjust=true,
   basewidth=0.55em,
   mathescape=true,
   framerule=0.5ex,
   framesep=1em,
   deletekeywords={null},
   rulecolor=\\color{LeftBarClickable},
   escapechar=^
}

\\lstnewenvironment{${languageName}Output}{\\lstset{style=${languageName}Output}}{}
\\lstnewenvironment{${languageName}OutputLatex}{\\lstset{style=${languageName}OutputLatex}}{}
\\lstnewenvironment{${languageName}Prompt}{\\lstset{style=${languageName}Output}}{}
\\lstnewenvironment{${languageName}PromptLatex}{\\lstset{style=${languageName}OutputLatex}}{}
\\lstnewenvironment{${languageName}Lonely}{\\lstset{style=${languageName}Output,aboveskip=1ex,belowskip=1ex}}{}
\\lstnewenvironment{${languageName}LonelyLatex}{\\lstset{style=${languageName}OutputLatex,aboveskip=1ex,belowskip=1ex}}{}

\\lstnewenvironment{${languageName}OutputSmall}{\\lstset{style=${languageName}OutputSmall}}{}
\\lstnewenvironment{${languageName}OutputLatexSmall}{\\lstset{style=${languageName}OutputLatexSmall}}{}
\\lstnewenvironment{${languageName}PromptSmall}{\\lstset{style=${languageName}OutputSmall}}{}
\\lstnewenvironment{${languageName}PromptLatexSmall}{\\lstset{style=${languageName}OutputLatexSmall}}{}
\\lstnewenvironment{${languageName}LonelySmall}{\\lstset{style=${languageName}OutputSmall,aboveskip=1ex,belowskip=1ex}}{}
\\lstnewenvironment{${languageName}LonelyLatexSmall}{\\lstset{style=${languageName}OutputLatexSmall,aboveskip=1ex,belowskip=1ex}}{}

\\lstnewenvironment{${languageName}OutputFootnote}{\\lstset{style=${languageName}OutputFootnote}}{}
\\lstnewenvironment{${languageName}OutputLatexFootnote}{\\lstset{style=${languageName}OutputLatexFootnote}}{}
\\lstnewenvironment{${languageName}PromptFootnote}{\\lstset{style=${languageName}OutputFootnote}}{}
\\lstnewenvironment{${languageName}PromptLatexFootnote}{\\lstset{style=${languageName}OutputLatexFootnote}}{}
\\lstnewenvironment{${languageName}LonelyFootnote}{\\lstset{style=${languageName}OutputFootnote,aboveskip=1ex,belowskip=1ex}}{}
\\lstnewenvironment{${languageName}LonelyLatexFootnote}{\\lstset{style=${languageName}OutputLatexFootnote,aboveskip=1ex,belowskip=1ex}}{}


\\lstdefinestyle{${languageName}OutputSmall}{
   language=${languageName},
   basicstyle=\\exercisecodesize\\usefont{T1}{lmtt}{m}{sl},
   showstringspaces=false,
   showspaces=false,
   keepspaces=true,
   columns=fullflexible,
   fontadjust=true,
   basewidth=0.55em,
   mathescape=false,
   framerule=0.5ex,
   framesep=1em,
   deletekeywords={null},
   rulecolor=\\color{LeftBarClickable},
   resetmargins=true,
   escapechar=^
}
\\lstdefinestyle{${languageName}OutputLatexSmall}{
   language=${languageName},
   basicstyle=\\exercisecodesize\\usefont{T1}{lmtt}{m}{sl},
   showstringspaces=false,
   showspaces=false,
   keepspaces=true,
   columns=fullflexible,
   fontadjust=true,
   basewidth=0.55em,
   mathescape=true,
   framerule=0.5ex,
   framesep=1em,
   deletekeywords={null},
   rulecolor=\\color{LeftBarClickable},
   resetmargins=true,
   escapechar=^
}

\\lstdefinestyle{${languageName}OutputFootnote}{
   language=${languageName},
   basicstyle=\\footnotecodesize\\usefont{T1}{lmtt}{m}{sl},
   showstringspaces=false,
   showspaces=false,
   keepspaces=true,
   columns=fullflexible,
   fontadjust=true,
   basewidth=0.55em,
   mathescape=false,
   framerule=0.5ex,
   framesep=1em,
   deletekeywords={null},
   rulecolor=\\color{LeftBarClickable},
   escapechar=^
}
\\lstdefinestyle{${languageName}OutputLatexFootnote}{
   language=${languageName},
   basicstyle=\\footnotecodesize\\usefont{T1}{lmtt}{m}{sl},
   showstringspaces=false,
   showspaces=false,
   keepspaces=true,
   columns=fullflexible,
   fontadjust=true,
   basewidth=0.55em,
   mathescape=true,
   framerule=0.5ex,
   framesep=1em,
   deletekeywords={null},
   rulecolor=\\color{LeftBarClickable},
   escapechar=^
}

\\lstdefinestyle{${languageName}Smaller}{
   language=${languageName},
   basicstyle=\\exercisecodesize\\usefont{T1}{lmtt}{m}{n}, %\\fontsize{8.5}{9.5pt}\\selectfont
   keywordstyle=\\usefont{T1}{lmtt}{b}{n},
   commentstyle=\\usefont{T1}{ptm}{m}{it},
   showstringspaces=false,
   showspaces=false,
   keepspaces=true,
   fontadjust=true,
   basewidth=0.55em,
   mathescape=true,
   resetmargins=true,
   escapechar=^
}
\\lstnewenvironment{${languageName}Smaller}{\\lstset{style=${languageName}LatexSmall}}{}

\\usepackage{epigraph}
%\\renewcommand{\\textflush}{flushepinormal} %% Uncomment to get justified epigraphs
\\renewcommand{\\sourceflush}{flushleft}
\\makeatletter
\\newlength\\interepigraphskip
\\setlength\\interepigraphskip{5pt}
\\setlength\\beforeepigraphskip{0pt}
\\setlength\\afterepigraphskip{13pt}
\\renewcommand\\epigraph[3][\\interepigraphskip]{\\vspace{\\beforeepigraphskip}
  {\\epigraphsize\\begin{\\epigraphflush}\\begin{minipage}{\\epigraphwidth}
    \\@epitext{#2}\\\\[#1] \\@episource{#3}
    \\end{minipage}\\end{\\epigraphflush}
    \\vspace{\\afterepigraphskip}}}
\\makeatother
\\setlength\\epigraphwidth{11cm}
\\setlength\\epigraphrule{0pt}
\\newcommand{\\quotationdash}{---} %% the purist can look for a "quotation dash" instead

\\usepackage{xcolor}

\\definecolor{DarkGreen}{rgb}{0.0, 0.2, 0.13}
\\definecolor{Turquoise}{rgb}{0.19, 0.84, 0.78}

\\usepackage[maxfloats=266]{morefloats}

\\setlength\\marginparwidth{4cm}

\\setlength\\marginparsep{7pt}

\\DeclareRobustCommand{\\indexmarginpar}[1]{%
 \\marginpar[{\\setstretch{0.5}\\raggedleft\\color{blue}\\footnotesize\\sffamily#1}]{\\parbox{\\marginparwidth}{\\setstretch{0.5}\\raggedright\\color{blue}\\footnotesize\\sffamily#1}}}

\\DeclareRobustCommand{\\indexdeclarationmarginpar}[1]{%
 \\marginpar[{\\setstretch{0.5}\\raggedleft\\color{purple}\\footnotesize\\sffamily#1}]{{\\setstretch{0.5}\\raggedright\\color{purple}\\footnotesize\\sffamily#1}}}

\\DeclareRobustCommand{\\indexusemarginpar}[1]{%
 \\marginpar[{\\setstretch{0.5}\\raggedleft\\color{red}\\footnotesize\\sffamily#1}]{{\\setstretch{0.5}\\raggedright\\color{red}\\footnotesize\\sffamily#1}}}

\\DeclareRobustCommand{\\subindexmarginpar}[1]{%
 \\marginpar[{\\setstretch{0.5}\\raggedleft\\color{DarkGreen}\\footnotesize\\sffamily#1}]{\\parbox{\\marginparwidth}{\\setstretch{0.5}\\raggedright\\color{DarkGreen}\\footnotesize\\sffamily#1}}}

\\DeclareRobustCommand{\\subindexusemarginpar}[1]{%
 \\marginpar[{\\setstretch{0.5}\\raggedleft\\color{Turquoise}\\footnotesize\\sffamily#1}]{\\parbox{\\marginparwidth}{\\setstretch{0.5}\\raggedright\\color{Turquoise}\\footnotesize\\sffamily#1}}}

\\DeclareRobustCommand{\\subindexdeclarationmarginpar}[1]{%
 \\marginpar[{\\setstretch{0.5}\\raggedleft\\color{green}\\footnotesize\\sffamily#1}]{\\parbox{\\marginparwidth}{\\setstretch{0.5}\\raggedright\\color{green}\\footnotesize\\sffamily#1}}}

\\DeclareRobustCommand{\\ordermarginpar}[1]{%
 \\marginpar[{\\setstretch{0.5}\\raggedleft\\color{brown}\\footnotesize\\sffamily#1}]{\\parbox{\\marginparwidth}{\\setstretch{0.5}\\raggedright\\color{brown}\\footnotesize\\sffamily#1}}}

\\newcommand{\\indexinline}[1]{{\\color{blue}\\textsf{[#1]} }}
\\newcommand{\\indexdeclarationinline}[1]{{\\color{purple}\\textsf{[#1]} }}
\\newcommand{\\indexuseinline}[1]{{\\color{red}\\textsf{[#1]} }}
\\newcommand{\\subindexinline}[1]{{\\color{DarkGreen}\\textsf{[#1]} }}
\\newcommand{\\subindexdeclarationinline}[1]{{\\color{green}\\textsf{[#1]} }}
\\newcommand{\\subindexuseinline}[1]{{\\color{Turquoise}\\textsf{[#1]} }}
\\newcommand{\\orderinline}[1]{{\\color{brown}\\textsf{[#1]} }}
\\newcommand{\\seeinline}[1]{{\\color{black}\\textsf{[#1]} }}
\\newcommand{\\seealsoinline}[1]{{\\color{gray}\\textsf{[#1]} }}

\\newcommand{\\lt}{\\ensuremath{<}}% Less than
\\newcommand{\\gt}{\\ensuremath{>}}% Greater than

\\hyphenation{Solution Java-Script}

\\newsavebox\\lstbox

\\newcommand{\\gobbleit}[1]{}
\\newcommand{\\Also}[1]{\\emph{See also} #1}
\\newcommand{\\nn}[1]{#1$\\,$\\emph{n}}
\\newcommand{\\nndd}[1]{\\emph{#1}$\\,$\\emph{n}}
\\newcommand{\\xx}[2]{#2 (ex. #1)}
\\newcommand{\\xxdd}[2]{\\emph{#2} (ex. #1)}
\\newcommand{\\ff}[2]{#2 (fig. #1)}
\\newcommand{\\dd}[1]{\\textit{#1}}
\\newcommand\\klammeraffe{@}

\\let\\oldaddcontentsline\\addcontentsline
\\makeindex[\columnsep=2pc]

% to avoid spurious white space around index entries
\\let\\oldindex\\index
\\renewcommand*{\\index}[1]{\\oldindex{#1}\\ignorespaces\\ignorespacesafterend}

`;

export const frontmatter = `
\\begin{document}
\\renewcommand\\rmdefault{ptm}
\\renewcommand\\ttdefault{lmtt}

\\frontmatter

\\HalfTitle{\\fontsize{16}{20}\\selectfont Structure and Interpretation of Computer Programs
\\begin{minipage}{12cm}
\\vspace{3.5mm}
\\normalsize {\\fontsize{13}{18}\\selectfont ${editionName} Edition}
\\end{minipage}
}

\\halftitlepage

\\cleardoublepage

\\Title{\\fontsize{16}{20}\\selectfont Structure and Interpretation of Computer Programs}

\\edition{\\fontsize{13}{18}\\selectfont ${editionName} Edition}

${
  isScheme
    ? `\\BookAuthor{\\fontsize{13}{18}\\selectfont Harold Abelson and Gerald Jay Sussman
\\begin{minipage}{12cm}
\\vspace{3.5mm}
with Julie Sussman
\\end{minipage}
\\begin{minipage}{12cm}
\\vspace{3.5mm}
foreword by Alan J. Perlis
\\end{minipage}
}

\\imprint{The MIT Press\\\\
Cambridge, Massachusetts\\\\
London, England}

\\begin{copyrightpage}
\\footnotesize
\\vspace{-9em}
\\copyright\\ 1996 Massachusetts Institute of Technology

This work is licensed under a Creative Commons Attribution-ShareAlike 4.0
International License (CC BY-SA 4.0).
To view a copy of this license, visit
\\url{http://creativecommons.org/licenses/by-sa/4.0/}.
Based on a work at \\url{http://mitpress.mit.edu/sicp/}.

\\vspace{1mm}

\\centerline{\\includegraphics[width=24mm]{{img\\string_original/}BY-SA.png}}

\\vspace{-1mm}

The second edition of \\emph{Structure and Interpretation of Computer
Programs} was published in 1996 by The MIT Press and McGraw-Hill.
This version is maintained by the Source Academy. A comparison edition
available at \\url{http://sicp.sourceacademy.org} shows it side by side with
the JavaScript adaptation.

The figures are derived
from figures created by Andres Raba in 2015 and are also subject to
CC BY-SA.

The original image of MIT founder William Barton Rogers
in section 2.2.4 is courtesy MIT Museum.

This book was set in Times using the \\LaTeX\\ typesetting system
and ancillary scripts (see \\url{https://github.com/source-academy/sicp}).
\\end{copyrightpage}

`
    : `\\BookAuthor{\\fontsize{13}{18}\\selectfont Harold Abelson and Gerald Jay Sussman
\\begin{minipage}{12cm}
\\vspace{3.5mm}
${languageName === "Python" ? "adapted to Python by Martin Henz" : "adapted to JavaScript by Martin Henz and Tobias Wrigstad"}
\\end{minipage}${
        languageName === "Python"
          ? ""
          : `
\\begin{minipage}{12cm}
\\vspace{3.5mm}
with Julie Sussman
\\end{minipage}`
      }
}

\\imprint{${
        languageName === "Python"
          ? `Publisher\\\\
Publisher location`
          : `The MIT Press\\\\
Cambridge, Massachusetts\\\\
London, England`
      }}

\\begin{copyrightpage}
\\footnotesize
\\vspace{-9em}
\\copyright\\ ${languageName === "Python" ? "2026 Martin Henz" : "2022 Massachusetts Institute of Technology"}

This book is published by ${languageName === "Python" ? "the Publisher" : "The MIT Press"} under
a Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International License
(CC BY-NC-SA).
To view a copy of this license, visit
\\url{http://creativecommons.org/licenses/by-nc-sa/4.0/}.

\\vspace{1mm}

\\centerline{\\includegraphics[width=24mm]{{img\\string_original/}BY-NC-SA.png}}

\\vspace{-1mm}

The text of this book is derived
from the book \\emph{Structure and Interpretation of Computer
Programs, Second Edition}, 1996, (SICP) and is subject to
a Creative Commons Attribution-ShareAlike 4.0 International License
(CC BY-SA). A comparison edition available at 
\\url{http://sicp.sourceacademy.org} indicates the changes that were made 
to the text.
The figures are derived
from figures created by Andres Raba in 2015 and are also subject to
CC BY-SA.
To view a copy of this license, visit
\\url{http://creativecommons.org/licenses/by-sa/4.0/}.

\\vspace{1mm}

\\centerline{\\includegraphics[width=24mm]{{img\\string_original/}BY-SA.png}}

\\vspace{-1mm}

The ${languageName} programs in this book are derived
from the Scheme programs in SICP and are subject to
the GNU General Public License v3.0. To view a copy of this license,
visit \\url{https://www.gnu.org/licenses/gpl-3.0.html}.

\\vspace{1mm}

\\centerline{\\includegraphics[width=27mm]{{img\\string_original/}gpl-v3.pdf}}

\\vspace{-1mm}

The original image of MIT founder William Barton Rogers
in section 2.2.4 is courtesy MIT Museum.

The cover image is adapted from \\emph{Le Moyen Age et la Renaissance},  
Paris, 1848--1851.

This book was set in Times by the authors using the \\LaTeX\\ typesetting system 
and ancillary scripts (see \\url{https://github.com/source-academy/sicp})${
        languageName === "Python"
          ? "."
          : `, and
was printed and bound in the United States of America.`
      }

${
  languageName === "Python"
    ? ""
    : `Library of Congress Cataloging-in-Publication Data

Names: Abelson, Harold, author. | Sussman, Gerald Jay, author. | Henz, Martin, adapter. | \\\\
\\hspace{1em}Wrigstad, Tobias, adapter. | Sussman, Julie, other.\\\\
Title: Structure and interpretation of computer programs / Harold Abelson and Gerald Jay\\\\
\\hspace{1em} Sussman; adapted to JavaScript by Martin Henz and Tobias Wrigstad; with Julie Sussman.\\\\
Description: Javascript edition. | Cambridge : The MIT Press, [2022] | Series: MIT electrical\\\\
\\hspace{1em} engineering and computer science series | Includes bibliographical references and index.\\\\
Identifiers: LCCN 2021047249 | ISBN 9780262543231 (paperback)\\\\
Subjects: LCSH: Computer programming. | JavaScript (Computer program language)\\\\
Classification: LCC QA76.6 .A255 2022 | DDC 005.13--dc23\\\\
LC record available at \\url{https://lccn.loc.gov/2021047249}

10\\quad9\\quad8\\quad7\\quad6\\quad5\\quad4\\quad3\\quad2\\quad1`
}
\\end{copyrightpage}

`
}\\dedication{\\hspace{2.5cm}\\normalsize This book is dedicated, in respect and admiration, \\\\[2mm]
\\hspace{3.45cm}to the spirit that lives in the computer.}

\\begin{epigraphpage}
\\epigraph{\\hspace{-1.05cm}\\begin{minipage}{11.5cm}\\normalsize\`\`I think it's extraordinarily important that we in computer science keep
fun in computing. When it started out, it was an awful lot of fun. Of
course, the paying customers got shafted every now and then, and after a
while we began to take their complaints seriously. We began to feel as
though we really were responsible for the successful, error-free, perfect
use of these machines. I don't think we are. I think we're responsible for
stretching them, setting them off in new directions, and keeping fun in the
house. Fun comes in many ways. Fun comes in making a discovery, proving a
theorem, writing a program, breaking a code. Whatever form or sense it
comes in I hope the field of computer science never loses its sense of fun.
Above all, I hope we don't become missionaries. What you know about
computing other people will learn. Don't feel as though the key to
successful computing is only in your hands. What's in your hands, I think
and hope, is intelligence: the ability to see the machine as more than when
you were first led up to it, that you can make it more.''\\end{minipage}}{\\normalsize\\hspace{-1.2cm}\\quotationdash{}Alan J. Perlis (April 1, 1922--February 7, 1990)}
\\end{epigraphpage}


%% \\\\hypersetup{linkcolor=black} %% For final build
\\pagestyle{TOC}
\\thispagestyle{chapter-open}
\\tableofcontents{}
\\cleardoublepage

\\pagestyle{Main}
${
  languageName === "Python" || isScheme
    ? ""
    : `\\pagestyle{Foreword}
\\input{./others/02foreword02.tex}

\\cleardoublepage
`
}\\pagestyle{Foreword1984}
\\input{./others/02foreword84.tex}

\\cleardoublepage
${
  languageName === "Python" || isScheme
    ? ""
    : `\\pagestyle{Preface}
\\input{./others/03prefaces03.tex}
`
}\\pagestyle{Preface1996}
\\input{./others/03prefaces96.tex}
%% \\pagestyle{Preface1984}
%% \\input{./others/03prefaces84.tex}

${
  languageName === "Python"
    ? ""
    : `\\cleardoublepage
\\pagestyle{Acknowledgements}
\\input{./others/04acknowledgements04.tex}`
}
%% \\input{./others/05acknowledgements05.tex}

\\cleardoublepage

\\HalfTitle{\\fontsize{16}{20}\\selectfont Structure and Interpretation of Computer Programs
\\begin{minipage}{12cm}
\\vspace{3.5mm}
\\normalsize {\\fontsize{13}{18}\\selectfont ${editionName} Edition}
\\end{minipage}
}
\\halftitlepage
\\cleardoublepage

\\mainmatter
\\pagestyle{Main}

`;

export const ending = `
\\input{./others/06see06.tex}

%\\chapter*{Solution To Exercises}
%\\addcontentsline{toc}{chapter}{Solution To Exercises}
%\\shipoutAnswer

\\newpage
\\renewcommand{\\chaptermark}[1]{\\markboth{References}{References}}
\\input{./others/97references97.tex}

\\newpage
\\markboth{}{}
%% Shrink code size
\\def\\inlinecodesize{\\protect\\inlineexercisecodesize}

%% imakeidx package not working as advertized in our case, due to "mit" class file
%% so we are resorting to the following hack:
%% (1) create a phantom section for hyperref to link the following table-of-contents
%%     entry correctly
%% (2) manually add the table-of-contents line for "Index"
%% (3) suppress creation of table-of-contents lines by re-declaring addcontentsline
%%     to be a noop
%% (4) print the index via "mit" printindex, where the headline is a vbox that 
%%     contains the desired prologue
%% (5) restore the original addcontentsline

\\phantomsection
\\addcontentsline{toc}{chapter}{Index}
\\renewcommand{\\addcontentsline}[3]{}
\\printindex{${outputBaseName}}{\\vbox{Index\\vspace{8mm}\\newline \\small \\normalfont ${isScheme ? "" : `Page numbers for ${languageName} declarations are in \\textit{italics}.\\newline `}Page numbers followed by \\textit{n} indicate footnotes.}}
\\renewcommand{\\addcontentsline}[3]{\\oldaddcontentsline{#1}{#2}{#3}}

%% Restore code size
\\def\\inlinecodesize{\\protect\\INLINECODESIZE}

\\newpage
\\markboth{}{}
\\chapter*{List of Exercises}
\\LOE{}
\\addcontentsline{toc}{chapter}{List of Exercises}
\\listofexercises

\\end{document}
`;
