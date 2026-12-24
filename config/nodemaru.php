<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Parameters written in the compiled shaders
    |--------------------------------------------------------------------------
    |
    | A constant is faster than a parameter, but changing it compiles the shader again.
    |
    | "choices": only options, switches and what is visible (recommended). Sliders and colors stay
    |            immediate, and what can really be skipped is skipped.
    | "all":     numbers and colors too. A little faster with some patches, but each change of a
    |            slider is visible only when the new shader is ready.
    |
    | Users can choose for their own browser in the Settings.
    |
    */

    'fixed_parameters' => env('NODEMARU_FIXED_PARAMETERS', 'choices') === 'all' ? 'all' : 'choices',

];
