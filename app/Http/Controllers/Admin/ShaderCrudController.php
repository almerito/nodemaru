<?php

namespace App\Http\Controllers\Admin;

use App\Http\Requests\ShaderRequest;
use App\Models\Shader;
use Backpack\CRUD\app\Http\Controllers\CrudController;
use Backpack\CRUD\app\Library\CrudPanel\CrudPanelFacade as CRUD;

class ShaderCrudController extends CrudController
{
    use \Backpack\CRUD\app\Http\Controllers\Operations\ListOperation;
    use \Backpack\CRUD\app\Http\Controllers\Operations\CreateOperation;
    use \Backpack\CRUD\app\Http\Controllers\Operations\UpdateOperation;
    use \Backpack\CRUD\app\Http\Controllers\Operations\DeleteOperation;

    public function setup()
    {
        CRUD::setModel(Shader::class);
        CRUD::setRoute(config('backpack.base.route_prefix') . '/shader');
        CRUD::setEntityNameStrings('node', 'nodes');
    }

    protected function setupListOperation()
    {
        // The nodes which wait for the publication go first
        CRUD::addClause('orderByRaw', "case when status = 'pending' then 0 else 1 end");
        CRUD::column('label');
        CRUD::column('slug');
        CRUD::column('category')->type('relationship')->attribute('label');
        CRUD::column('author')->type('relationship')->attribute('name');
        CRUD::column('user')->type('relationship')->attribute('name')->label('Owner');
        CRUD::column('status');
        CRUD::column('updated_at')->type('datetime');
    }

    protected function setupCreateOperation()
    {
        CRUD::setValidation(ShaderRequest::class);

        $third = ['class' => 'form-group col-md-4'];
        CRUD::field('label')->type('text')->wrapper($third);
        CRUD::field('slug')->type('text')->wrapper($third)->hint('Used by the patches: do not change it once published');
        CRUD::field('status')->type('select_from_array')->options(array_combine(Shader::STATUSES, Shader::STATUSES))->default('private')->wrapper($third);
        CRUD::field('shader_category_id')->type('select')->label('Category')->entity('category')->attribute('label')->model(\App\Models\ShaderCategory::class)->wrapper($third);
        CRUD::field('shader_author_id')->type('select')->label('Author')->entity('author')->attribute('name')->model(\App\Models\ShaderAuthor::class)->wrapper($third);
        CRUD::field('order')->type('number')->default(0)->wrapper($third);
        CRUD::field('description')->type('text')->hint('What it does, in one sentence');
        CRUD::field('help')->type('textarea')->label('How to use')->attributes(['rows' => 4])->hint('One tip for each line: what to connect, good values, an idea');
        CRUD::field('code')->type('textarea')
            ->attributes(['rows' => 28, 'spellcheck' => 'false', 'style' => 'font-family: monospace; white-space: pre; tab-size: 4;'])
            ->default("uniform sampler2D image;\nuniform float amount; // 0..1 = 0.5\n\nvec4 render(vec2 uv) {\n    return texture(image, uv) * amount;\n}\n")
            ->hint('Inputs and controls are read from the uniforms. With <code>uniform sampler2D image;</code> the node is an effect, without it a source.');
    }

    protected function setupUpdateOperation()
    {
        $this->setupCreateOperation();
    }
}
