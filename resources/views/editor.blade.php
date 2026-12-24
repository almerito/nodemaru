<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <meta name="color-scheme" content="dark">
    <title>{{ config('app.name') }}</title>
    <link rel="icon" type="image/png" href="{{ asset('images/favicon.png') }}">
    <script id="boot" type="application/json">@json($boot)</script>
    @vite(['resources/css/editor.css', 'resources/js/editor/main.ts'])
</head>
<body>
    <header id="top">
        <button type="button" class="icon-button" data-action="toggle-left" data-icon="left" aria-controls="palette"></button>
        <img src="{{ asset('images/logo-white.png') }}" alt="{{ config('app.name') }}">
        <button type="button" id="file" data-action="file-menu" aria-haspopup="menu" title="Patch">
            <b id="patch-name"></b><small id="patch-state"></small>
        </button>
        <div class="tools">
            <button type="button" class="icon-button" data-action="undo" data-icon="undo" title="Undo (Ctrl+Z)" aria-label="Undo"></button>
            <button type="button" class="icon-button" data-action="redo" data-icon="redo" title="Redo (Ctrl+Y)" aria-label="Redo"></button>
            <button type="button" class="icon-button" data-action="arrange" data-icon="arrange" title="Arrange the nodes" aria-label="Arrange the nodes"></button>
            <button type="button" class="icon-button" data-action="fit" data-icon="fit" title="See all the nodes (Home)" aria-label="See all the nodes"></button>
        </div>
        <div class="tools end">
            @if ($boot['user'])
                <button type="button" class="icon-button" data-action="messages" data-icon="bell" title="Messages" aria-label="Messages"><span id="messages-count" hidden></span></button>
            @endif
            <button type="button" class="icon-button" data-action="settings" data-icon="settings" title="Settings" aria-label="Settings"></button>
            <button type="button" class="icon-button" data-action="help-menu" data-icon="help" title="Help" aria-label="Help" aria-haspopup="menu"></button>
            <button type="button" id="account" data-action="account" data-icon="user"><span id="account-name">Sign in</span></button>
            <button type="button" class="icon-button" data-action="toggle-right" data-icon="right" aria-controls="side"></button>
        </div>
    </header>

    <nav id="palette" aria-label="Nodes">
        <input type="search" id="palette-search" placeholder="Search a node ( / )" aria-label="Search a node" autocomplete="off" spellcheck="false">
        <div id="palette-list"></div>
    </nav>

    <main>
        <div id="graph"></div>
        <div id="graph-hint" hidden>
            <p><b>Double click here to add a node</b>, or press <kbd>A</kbd>.</p>
            <p>An image starts from a <i style="--c:#2fb8a6">Source</i>, goes through the <i style="--c:#8c7bf7">Effects</i> and ends in an <i style="--c:#ee5f7d">Output</i>.</p>
            <p><button type="button" class="button" data-action="open">Open an example</button></p>
        </div>
        <section id="code" aria-label="Shader" hidden>
            <header>
                <b id="code-title"></b><small id="code-state"></small>
                <button type="button" class="button" id="code-reset">Back to the original</button>
                <button type="button" class="button" id="code-save">Save in the library...</button>
                <button type="button" class="icon-button" id="code-close" data-icon="close" title="Close" aria-label="Close"></button>
            </header>
            <div id="code-editor"></div>
            <div id="code-errors" role="alert"></div>
        </section>
        <footer id="strip">
            <button type="button" class="icon-button" data-action="scenes" data-icon="scenes"></button>
            <div id="scenes"></div>
            <button type="button" class="icon-button" data-action="add-scene" data-icon="plus" title="New scene" aria-label="New scene"></button>
        </footer>
    </main>

    <aside id="side" aria-label="Preview and properties">
        <div id="stage">
            <canvas id="stage-canvas"></canvas>
            <button type="button" id="stage-look" data-action="look-stop" title="Back to the outputs" hidden>Not the output: only <b id="stage-look-name"></b> <u>Back to the output</u></button>
        </div>
        <div id="transport">
            <button type="button" class="icon-button" data-action="toggle" data-icon="pause"></button>
            <button type="button" class="icon-button" data-action="restart" data-icon="restart" title="Restart from the beginning (R)" aria-label="Restart"></button>
            <button type="button" class="icon-button" data-action="record" data-icon="record"></button>
            <span id="record-time"></span>
            <small id="stage-info"></small>
            <button type="button" class="icon-button" data-action="full" data-icon="full" title="Full screen (F)" aria-label="Full screen"></button>
        </div>
        <p id="stage-error" role="alert"></p>
        <div id="inspector"></div>
    </aside>

    <div id="toasts"></div>
    @include('partials.guide')
    <noscript>Nodemaru needs JavaScript and WebGL 2.</noscript>
</body>
</html>
