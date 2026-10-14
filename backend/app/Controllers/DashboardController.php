<?php
namespace App\Controllers;
use App\Core\Response;
use App\Models\Dashboard;
class DashboardController extends BaseController
{
    public function show(array $user): void { Response::success((new Dashboard())->summary($user)); }
}
