<?php

declare(strict_types=1);

use Phinx\Migration\AbstractMigration;
use Phinx\Db\Adapter\MysqlAdapter;

/**
 * Add population_year, the reference year of population, to states and counties. It is empty where the year of a
 * figure is not known. cities got the same column in schema.sql in October 2026.
 */
final class AddPopulationYearToStatesAndCounties extends AbstractMigration
{
    /** Add the nullable column after population on both tables; phinx can reverse it. */
    public function change(): void
    {
        foreach (['states', 'counties'] as $name) {
            $this->table($name)
                ->addColumn('population_year', 'integer', [
                    'signed' => false, 'limit' => MysqlAdapter::INT_SMALL, 'null' => true, 'default' => null,
                    'after' => 'population', 'comment' => 'Reference year of population (census or official estimate)',
                ])
                ->update();
        }
    }
}
