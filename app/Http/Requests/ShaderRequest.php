<?php

namespace App\Http\Requests;

use App\Models\Shader;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ShaderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return backpack_auth()->check();
    }

    public function rules(): array
    {
        return [
            'slug' => ['required', 'max:100', 'regex:/^[a-z][a-z0-9-]*$/', Rule::unique('shaders', 'slug')->ignore($this->route('id') ?? $this->input('id'))],
            'label' => 'required|max:100',
            'description' => 'nullable|max:255',
            'help' => 'nullable|string|max:2000',
            'shader_category_id' => 'required|exists:shader_categories,id',
            'shader_author_id' => 'nullable|exists:shader_authors,id',
            'status' => ['required', Rule::in(Shader::STATUSES)],
            'code' => ['required', 'string', 'max:200000', 'regex:/\bvec4\s+render\s*\(/'],
            'order' => 'nullable|integer|min:0|max:65535',
        ];
    }

    public function messages(): array
    {
        return [
            'slug.regex' => 'Use lowercase letters, numbers and dashes.',
            'code.regex' => 'The code needs the function: vec4 render(vec2 uv)',
        ];
    }
}
